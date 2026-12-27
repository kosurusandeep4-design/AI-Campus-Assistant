# CampusAI — Your smarter campus companion

CampusAI is a student-focused assistant for learning, study planning, exam preparation, productivity and career readiness.

## Current experience

- Responsive workspace with a compact sidebar, quick prompts and a dedicated chat area.
- Study, exam preparation, subject explanation and career prompt cards.
- Chat conversation context for follow-up questions during the current session.
- Browser voice input where supported and optional spoken answers.
- Accessible focus states, keyboard submission, mobile navigation and reduced-motion support.
- Server-side Gemini integration; the API key is never sent to the browser.
- A health endpoint for deployment monitoring.

## Official VIIT campus knowledge

CampusAI now includes a small, curated knowledge snapshot based on public pages from Vignan's Institute of Information Technology (VIIT): institution overview, academic infrastructure, programmes, hostels, transport, IT infrastructure and administration contacts. Institution-specific answers are retrieved from these entries and include clickable official source links. The retrieval runs locally with Node.js and adds no paid service or database.

The snapshot was reviewed on 2026-12-27. It is **not a live website crawler**: college pages can change, so the data file must be reviewed and refreshed periodically. Fees, current admission notices, exam timetables, attendance rules, live bus availability and other facts not covered by the snapshot are not guessed; CampusAI directs students to the official site instead.

Knowledge source: [Vignan's Institute of Information Technology](https://vignaniit.edu.in/). The curated entries and their source URLs are in `data/college-knowledge.json`, with retrieval in `knowledge.js`.

## Requirements

- Node.js 22 or later
- npm
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

## Run locally

1. Clone the repository.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env`.
4. Add your Gemini API key to `.env`.
5. Start the application:

   ```bash
   npm start
   ```

6. Open [http://localhost:3000](http://localhost:3000).

The application can start without a Gemini key so the homepage and health check remain available. General AI chat requests return a configuration message until the key is set. The deterministic campus-information safety response does not require a Gemini key.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For general AI chat | Server-side Google AI Studio API key |
| `GEMINI_MODEL` | No | Model ID; defaults to `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | No | Supabase project URL; defaults to the CampusAI production project |
| `SUPABASE_PUBLISHABLE_KEY` | No | Supabase publishable key; defaults to the public key used by the frontend |
| `COLLEGE_NAME` | No | Institution label for user-facing campus-data limitation messages; does not create a knowledge base |
| `PORT` | No | Port; defaults to `3000` locally |
| `NODE_ENV` | No | Runtime environment |

Never commit `.env` or expose the API key in frontend files.

## Tests

Run the built-in Node.js test suite:

```bash
npm test
```

Tests use a fake AI client and do not consume Gemini quota. They cover the health endpoint, redesigned homepage, request validation, campus-fact safeguards, conversation-context handling, missing AI configuration and the AI response contract.

## Deploy on Render

This repository includes a `render.yaml` Blueprint for a free Render web service.

1. Open [Render](https://render.com/) and connect your GitHub account.
2. Create or open the Blueprint for this repository.
3. The existing service is configured to deploy from `feature/production-readiness`; merge approved changes into that branch to update it.
4. Add `GEMINI_API_KEY` as a secret environment variable in the Render dashboard.
5. Deploy and wait for the health check to pass.
6. Open the `onrender.com` URL shown by Render.

Render free web services can sleep after inactivity and may take time to wake. Free hosting is suitable for a demo, not a guaranteed always-on production service.

## Security and reliability

- The chat API requires a valid Supabase Auth access token, including for anonymous guest sessions; the server verifies it with Supabase Auth before calling the AI provider.
- API credentials stay on the server.
- Request bodies and question lengths are limited.
- The chat endpoint has in-memory per-IP and per-authenticated-account rate limits, so changing IP addresses does not bypass the account quota.
- Student questions, API keys and raw provider responses are not written to application logs.
- Conversation context is limited to a small recent window and is sent only to the configured AI endpoint to answer the current chat.
- The rate limiter is per instance and resets when the service restarts; use a shared store if the application later scales to multiple instances.

## Next product phase

1. Connect an approved, source-tracked campus knowledge base.
2. Add retrieval tests for college-specific facts and source citations.
3. Add privacy controls and optional conversation export.
4. Expand accessibility and cross-browser voice testing.
5. Add monitoring and broader integration tests.


## General-purpose assistant and chat history

CampusAI is designed as a friendly general-purpose assistant for learning, writing, coding, planning and everyday questions. Its curated Vignan's Institute of Information Technology knowledge is used only when a question clearly refers to that institution. The assistant must not confuse Vignan's VIIT in Visakhapatnam with Vishwakarma Institute of Information Technology in Pune.

### Conversation history

- Conversations are saved in the current browser using localStorage.
- Users can start a new chat, search saved chats, reopen previous conversations, rename them and delete them.
- When a previous conversation is reopened, its recent messages are sent as context so follow-up questions can continue naturally.
- Up to 50 conversations are retained in the browser.
- This is device/browser-local storage: history does not sync across browsers or devices and may be lost if the browser's site data is cleared.
- The server does not persist provider-side conversation state; requests use the selected conversation's recent history and Gemini storage is disabled.

### Free-service approach

The existing Google AI Studio Gemini API integration remains configurable through `GEMINI_API_KEY` and `GEMINI_MODEL`. No paid database, hosted vector store or additional paid service is required for local chat history. Google AI Studio quotas and model availability are controlled by Google and can change; check its current terms before relying on a free quota.
