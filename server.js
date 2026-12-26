import "dotenv/config";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { OpenRouter } from "@openrouter/sdk";
import {
  classifyQuestion,
  detectResponseLanguage,
  isMessiAnchorQuestion,
  outOfScopeAnswer,
  PROFILE_CONTEXT,
  sanitizeModelAnswer
} from "./chat-policy.js";

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 3000);
const MAX_BODY_BYTES = 4096;
const MAX_QUESTION_LENGTH = 240;
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
const openrouter = apiKey ? new OpenRouter({ apiKey }) : null;
const requestTimes = new Map();

const STATIC_FILES = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/script.js", ["script.js", "text/javascript; charset=utf-8"]],
  ["/pics/pedro-chosco-57ULuO_yJEU-unsplash.jpg", ["pics/pedro-chosco-57ULuO_yJEU-unsplash.jpg", "image/jpeg"]],
  ["/pics/michael-lee-6J7eIvNwttQ-unsplash.jpg", ["pics/michael-lee-6J7eIvNwttQ-unsplash.jpg", "image/jpeg"]],
  ["/pics/no-direction-diYsdCA45FU-unsplash.jpg", ["pics/no-direction-diYsdCA45FU-unsplash.jpg", "image/jpeg"]],
  ["/pics/dwlly-GtW5djd6plg-unsplash.jpg", ["pics/dwlly-GtW5djd6plg-unsplash.jpg", "image/jpeg"]],
  ["/pics/766350dd5ce892a84d3e1bbcbb3f88f8.jpg", ["pics/766350dd5ce892a84d3e1bbcbb3f88f8.jpg", "image/jpeg"]],
  ["/pics/fffefd355b9526facb03084ed8cef709.jpg", ["pics/fffefd355b9526facb03084ed8cef709.jpg", "image/jpeg"]]
]);

function sendJson(response, status, data) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(data));
}

function applySecurityHeaders(response) {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  );
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    request.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON."), { status: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function isRateLimited(request) {
  const now = Date.now();
  const client = request.socket.remoteAddress || "unknown";
  const recent = (requestTimes.get(client) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    requestTimes.set(client, recent);
    return true;
  }
  recent.push(now);
  requestTimes.set(client, recent);
  return false;
}

export async function streamProfileAnswer(question, language = "en", client = openrouter, previousMessiQuestion = "") {
  const stream = await client.chat.send({
    chatGenerationParams: {
      model: "openrouter/free",
      messages: [
        {
          role: "system",
          content: `${PROFILE_CONTEXT}\n\nRESPONSE LANGUAGE\n${language === "roman-urdu"
            ? "Respond ONLY in natural Roman Urdu using the Latin alphabet. Do not use Urdu/Arabic script or English sentences. Keep names and official competition names unchanged. Example style: \"Messi ka poora naam Lionel Andrés Messi hai.\" Use this style for the entire response."
            : "Respond in English."}`
        },
        {
          role: "user",
          content: previousMessiQuestion
            ? `Earlier question establishing Lionel Messi as the topic: ${previousMessiQuestion}\nCurrent follow-up question: ${question}`
            : question
        }
      ],
      maxCompletionTokens: 1200,
      stream: true
    }
  }, { timeoutMs: 30_000 });

  let answer = "";
  let truncated = false;
  for await (const chunk of stream) {
    for (const choice of chunk.choices) {
      const content = choice.delta?.content;
      if (typeof content === "string") answer += content;
      if (choice.finishReason === "length") truncated = true;
    }
  }

  if (!answer || truncated) throw new Error("No complete answer was returned.");
  return sanitizeModelAnswer(answer, language);
}

async function handleChat(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    sendJson(response, 405, { error: "Use POST to send a chat message." });
    return;
  }
  if (request.headers.origin) {
    try {
      if (request.headers.host !== new URL(request.headers.origin).host) {
        sendJson(response, 403, { error: "Cross-origin requests are not allowed." });
        return;
      }
    } catch {
      sendJson(response, 403, { error: "Cross-origin requests are not allowed." });
      return;
    }
  }
  if (isRateLimited(request)) {
    sendJson(response, 429, { error: "Too many questions. Please wait a minute and try again." });
    return;
  }
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] || "")) {
    sendJson(response, 415, { error: "Send the question as JSON." });
    return;
  }

  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    sendJson(response, error.status || 400, { error: error.status === 413 ? error.message : "The request body could not be read." });
    return;
  }

  const question = typeof body?.message === "string" ? body.message.trim() : "";
  if (!question || question.length > MAX_QUESTION_LENGTH) {
    sendJson(response, 400, { error: `Enter a question of 1-${MAX_QUESTION_LENGTH} characters.` });
    return;
  }

  const language = detectResponseLanguage(question, body.language);
  const submittedContext = typeof body?.context === "string" ? body.context.trim() : "";
  const previousMessiQuestion = submittedContext.length <= MAX_QUESTION_LENGTH && isMessiAnchorQuestion(submittedContext)
    ? submittedContext
    : "";
  if (!openrouter) {
    sendJson(response, 503, {
      error: language === "roman-urdu"
        ? "Chatbot filhal dastiyab nahi. Barah-e-karam baad mein dobara koshish karein."
        : "The chatbot is unavailable right now. Please try again later."
    });
    return;
  }

  const classification = classifyQuestion(question, previousMessiQuestion);
  if (classification === "greeting") {
    sendJson(response, 200, {
      answer: language === "roman-urdu"
        ? "Assalam-o-alaikum! Aap Messi ke profile, career, family, achievements, skills ya doosre sawalat pooch sakte hain."
        : "Hello! Ask me about Lionel Messi's profile, career, family, achievements, skills, or other questions about him."
    });
    return;
  }
  if (classification !== "profile") {
    sendJson(response, 200, { answer: outOfScopeAnswer(language) });
    return;
  }
  try {
    const context = isMessiAnchorQuestion(question) ? "" : previousMessiQuestion;
    const answer = await streamProfileAnswer(question, language, openrouter, context);
    if (!answer) {
      sendJson(response, 502, {
        error: language === "roman-urdu"
          ? "Mehfooz jawab tayar nahi ho saka. Barah-e-karam dobara koshish karein."
          : "I couldn't prepare a safe answer. Please try again."
      });
      return;
    }
    sendJson(response, 200, { answer });
  } catch {
    console.error("Profile chat request failed.");
    sendJson(response, 502, {
      error: language === "roman-urdu"
        ? "Messi assistant filhal dastiyab nahi. Barah-e-karam dobara koshish karein."
        : "The Messi assistant is temporarily unavailable. Please try again."
    });
  }
}

async function handleRequest(request, response) {
  applySecurityHeaders(response);
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (url.pathname === "/api/chat") {
    await handleChat(request, response);
    return;
  }

  const asset = STATIC_FILES.get(url.pathname);
  if (request.method !== "GET" || !asset) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found.");
    return;
  }

  try {
    const content = await readFile(new URL(asset[0], import.meta.url));
    response.writeHead(200, {
      "Content-Type": asset[1],
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    response.end(content);
  } catch {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("The requested page could not be served.");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  createServer((request, response) => {
    handleRequest(request, response).catch(() => {
      if (!response.headersSent) sendJson(response, 500, { error: "The request could not be completed." });
      else response.destroy();
    });
  }).listen(PORT, HOST, () => {
    console.log(`Portfolio available at http://${HOST}:${PORT}`);
  });
}
