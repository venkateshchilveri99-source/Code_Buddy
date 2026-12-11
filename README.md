# AI Code Tutor

Node/Express backend (holds the API key, calls the Anthropic Messages API) + static frontend (CodeMirror editor, localStorage for progress/snippets/chat history).

## Setup
1. Install Node.js 18+.
2. `cd ai-code-tutor && npm install`
3. `cp .env.example .env` and put your Anthropic API key in `ANTHROPIC_API_KEY`.
4. `npm start` and open http://localhost:3000

The key lives only in `.env` on the server; the browser talks to `/api/ai`. The frontend loads CodeMirror, marked and DOMPurify from cdnjs, so an internet connection is needed.

## Files
- `server.js` – API proxy, prompt building (language, level, mode, explanation language), rate limit, error handling
- `public/index.html` – whole UI and logic

## Notes
- "Generate Output" is AI-predicted, not real execution.
- Progress, streak, snippets and chats are stored in the browser (localStorage), per device.
- To deploy, set the same environment variables on your host (Render, Railway, Fly, etc.).

## Use it outside claude.ai

The page at claude.ai only works inside claude.ai. To use the app anywhere, run the server (it must serve the page; do NOT double-click index.html):

**Locally:** `npm install && npm start`, then open http://localhost:3000

**Public website (free tier, e.g. Render):**
1. Push this folder to a GitHub repository (`.env` is git-ignored, so your key is not uploaded).
2. On https://render.com choose New → Blueprint (or Web Service), select the repo. Build: `npm install`, Start: `npm start`.
3. Add the environment variable `ANTHROPIC_API_KEY` in the dashboard. Deploy.
4. Open the URL Render gives you. Railway, Fly.io and any Node host work the same way.
