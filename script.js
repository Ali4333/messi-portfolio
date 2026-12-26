const chatPanel = document.querySelector("#chat-panel");
const chatLauncher = document.querySelector(".chat-launcher");
const chatClose = document.querySelector(".chat-close");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const chatMessages = document.querySelector("#chat-messages");
const chatLanguageStatus = document.querySelector("#chat-language-status");
const ROMAN_URDU_PATTERN = /\b(?:roman urdu|urdu|kya|kia|kaun|kon|kn|kais[ae]?|kyun|kyu|hai|hain|ho|ha|ka|ki|ke|mera|meri|mere|tum|aap|mujhe|kab|kahan|batao|bataye|paida|tareekh|kamyaabi|achivement)\b/i;
const MESSI_NAME_PATTERN = /\b(?:lionel|messi)\b/i;
let responseLanguage = "en";
let previousMessiQuestion = "";

function setResponseLanguage(language) {
  responseLanguage = language;
  chatLanguageStatus.textContent = `Messi assistant · ${language === "roman-urdu" ? "Roman Urdu" : "English"}`;
}

function getLanguageCommand(message) {
  const normalized = message.toLowerCase().replace(/[.!?]/g, "").trim();
  if (/^(?:(?:please )?(?:answer|respond|reply|speak) (?:in )?)?(?:roman )?urdu(?: mein)?(?: please)?$/.test(normalized)) return "roman-urdu";
  if (/^(?:(?:please )?(?:answer|respond|reply|speak) (?:in )?)?(?:english|angrezi)(?: please)?$/.test(normalized)) return "en";
  return null;
}

function setChatOpen(isOpen) {
  chatPanel.hidden = !isOpen;
  chatLauncher.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) chatInput.focus();
  else chatLauncher.focus();
}

function addMessage(text, className) {
  const message = document.createElement("div");
  message.className = `chat-message ${className}`;
  message.textContent = text;
  chatMessages.append(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatLauncher.addEventListener("click", () => {
  setChatOpen(chatPanel.hidden);
});

chatClose.addEventListener("click", () => {
  setChatOpen(false);
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const question = chatInput.value.trim();
  if (!question) {
    chatInput.focus();
    return;
  }

  addMessage(question, "user-message");
  chatInput.value = "";
  const languageCommand = getLanguageCommand(question);
  if (languageCommand) {
    setResponseLanguage(languageCommand);
    addMessage(
      languageCommand === "roman-urdu"
        ? "Theek hai, ab main Roman Urdu mein jawab dunga. English ke liye “English” likhein."
        : "Okay, I'll answer in English. Type “Urdu” to switch back.",
      "bot-message"
    );
    chatInput.focus();
    return;
  }
  if (ROMAN_URDU_PATTERN.test(question)) setResponseLanguage("roman-urdu");
  const language = responseLanguage;
  const mentionsMessi = MESSI_NAME_PATTERN.test(question);
  if (mentionsMessi) previousMessiQuestion = question;
  const submitButton = chatForm.querySelector("button[type='submit']");
  submitButton.disabled = true;
  chatInput.disabled = true;

  fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: question,
      language,
      context: mentionsMessi ? "" : previousMessiQuestion
    })
  })
    .then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The Messi assistant is temporarily unavailable. Please try again.");
      if (typeof result.answer !== "string" || !result.answer.trim()) {
        throw new Error("The Messi assistant returned an empty answer. Please try again.");
      }
      return result.answer;
    })
    .then((answer) => addMessage(answer, "bot-message"))
    .catch((error) => {
      const message = error instanceof Error && error.message !== "Failed to fetch"
        ? error.message
        : "Couldn't reach the Messi assistant. Please try again.";
      addMessage(message, "bot-message");
    })
    .finally(() => {
      submitButton.disabled = false;
      chatInput.disabled = false;
      chatInput.focus();
    });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !chatPanel.hidden) setChatOpen(false);
});
