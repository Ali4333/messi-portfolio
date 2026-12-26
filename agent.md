# Portfolio Website Agent Guide

## Goal

Build a polished, responsive portfolio website for Lionel Messi using the information in `messi-football.pdf`. Include an interactive chatbot that answers profile questions and other Lionel Messi questions from confident general knowledge. Treat the PDF as the source for facts it contains; do not invent personal details, statistics, quotes, or endorsements.

## Before implementation

- Inspect the existing project files and follow the project's established framework, scripts, and conventions.
- If this folder has no application scaffold, choose a minimal, well-supported setup appropriate for a small responsive website.
- Do not read, display, commit, or expose `.env` values. Use environment variables only where needed, and keep any chatbot provider key on the server side.
- Do not add dependencies unless they are needed for the implementation.

## Profile content

Use these facts from the supplied PDF:

- **Name:** Lionel Andrés Messi
- **Role:** Professional footballer
- **Description:** Argentine footballer known for exceptional dribbling, creativity, playmaking, and goal-scoring ability.
- **Born:** 24 June 1987, Rosario, Argentina
- **Nationality:** Argentine
- **Height:** 1.70 m
- **Preferred foot:** Left
- **Position:** Forward / Attacking Midfielder
- **Shirt number:** 10
- **Current club (as stated in the PDF):** Inter Miami CF
- **Previous clubs:** Paris Saint-Germain; FC Barcelona
- **National team:** Argentina
- **Professional debut:** 2004 — FC Barcelona
- **Achievements:** FIFA World Cup winner (2022); Copa América winner (2021 and 2024); eight-time Ballon d'Or winner; four-time UEFA Champions League winner; multiple Spanish La Liga titles.
- **Skills:** Dribbling; passing and playmaking; finishing; free kicks; ball control; vision and creativity.
- **Career summary:** Widely regarded as one of football's greatest players; celebrated for technical ability, vision, consistency, and achievements with FC Barcelona and Argentina.

The PDF says club and career information can change over time. Present time-sensitive claims as profile-provided information, and do not imply they have been independently verified or are current beyond the document.

## Website requirements

- Create a clear, polished portfolio with a strong opening section, profile, career history, achievements, skills, and career summary.
- Use an editorial football-inspired visual style guided by the PDF: deep navy, white, and restrained light-blue accents; strong typography; spacious layout; readable contrast.
- Make the page responsive and usable on mobile, tablet, and desktop.
- Include navigation to the main sections and clear hover, focus, and active states.
- Use semantic HTML, accessible labels, keyboard-operable controls, and reduced-motion-aware animation.
- Do not use unlicensed photos, logos, badges, or other copyrighted assets. The site must remain complete and attractive without them; use CSS, typography, and simple decorative shapes instead.
- Avoid unsupported statistics, fabricated career timelines, and external links unless they are verified and genuinely useful.

## Chatbot requirements

- Add a clearly discoverable chat launcher and an accessible chat panel with a greeting, message history, text input, and send control.
- Use the profile content as the source for facts it contains. For other questions about Lionel Messi, use general knowledge only when confident; make uncertainty clear and don't present it as a fact from the PDF. Do not answer unrelated topics.
- Resolve relevant follow-up questions from the current chat when the user omits Messi's name, using the most recent explicit Messi question as context. Continue to reject unrelated questions and questions about other people.
- Support English and Roman Urdu responses. Detect Roman Urdu questions and let visitors switch languages explicitly; write Roman Urdu in Latin characters, not Urdu script.
- Keep responses concise, respectful, and relevant to the portfolio.
- Provide a useful error message and retry path if the chatbot service is unavailable; do not silently fail.
- Never expose API keys or other secrets in browser code, logs, responses, or committed files. If an external AI provider is used, route requests through a server-side endpoint and read credentials from environment variables.
- Do not answer profile questions from a local FAQ. If the OpenRouter key is missing or the provider is unavailable, show an explicit error and retry path.
- Include basic input validation and safe rendering; treat user messages as text, not HTML.

## Completion checks

- Run the project's relevant build, lint, and test commands, or add only the minimal checks appropriate to the existing scaffold.
- Verify that the page renders at mobile and desktop widths, all section links work, and the chatbot can send a message and display a response.
- Report what was implemented and any setup required for an optional external chatbot provider. Never include secret values in the report.
