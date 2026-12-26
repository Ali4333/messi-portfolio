# Lionel Messi Player Profile

A static-style portfolio website served by a small Node.js server. The chatbot requires OpenRouter for profile answers: it streams responses from the server-side OpenRouter SDK and has no offline FAQ mode.

## Run locally

1. Install Node.js 20 or newer.
2. Install dependencies with `npm install`.
3. Set `OPENROUTER_API_KEY` in `.env` in the project root. Keep this file private; it is excluded by `.gitignore`.
4. Start the site with `npm.cmd start` in Windows PowerShell (`npm start` in other terminals) and open `http://127.0.0.1:3000`.

Chat answers require a valid `OPENROUTER_API_KEY` and an internet connection. If the key is missing, the chatbot shows a setup error; if OpenRouter is unavailable, it shows an error and retry guidance rather than answering from local data.

The chatbot defaults to English, detects Roman Urdu questions, and remembers the selected response language while the page remains open. Type `Urdu` or `Roman Urdu` to switch to Roman Urdu; type `English` to switch back. Roman Urdu replies use Latin letters, not Urdu script.

## Chatbot privacy and scope

- The browser sends chat messages only to this site's `/api/chat` endpoint.
- The server sends only in-scope questions and the profile facts from `messi-football.pdf` to OpenRouter. For a follow-up that omits Messi's name, it may also send the most recent explicit in-scope Messi question as context; this context is held only in the open page.
- The model uses the supplied profile first and may answer other Lionel Messi questions from general knowledge when confident; it declines unrelated topics and identifies uncertainty or time-sensitive information.
- The API key, provider errors, token usage, and reasoning data are never included in responses sent to the browser.
- The server rejects unrelated and prompt-injection-style requests before contacting OpenRouter, limits message size and request rate, and does not log messages.
- Profile questions are processed by OpenRouter. Do not send private or sensitive information in chat.

Run the focused tests with `npm test`.
