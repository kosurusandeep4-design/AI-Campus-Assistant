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

## Important campus-information limitation

CampusAI does **not** currently have a verified college knowledge base or live connection to an institution's official website. It must not invent college facilities, fees, transport routes, contacts, notices, policies, schedules or placement statistics. Requests for these facts receive a clear explanation that verified campus information is not connected yet.

To provide reliable institution-specific answers in a future phase, add an approved knowledge source (for example, official college documents or pages), track source URLs and update dates, and retrieve relevant passages before generating an answer. Do not treat a model's general knowledge as an official campus source.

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

- API credentials stay on the server.
- Request bodies and question lengths are limited.
- The chat endpoint has a basic in-memory per-IP rate limit.
- Student questions, API keys and raw provider responses are not written to application logs.
- Conversation context is limited to a small recent window and is sent only to the configured AI endpoint to answer the current chat.
- The rate limiter is per instance and resets when the service restarts; use a shared store if the application later scales to multiple instances.

## Next product phase

1. Connect an approved, source-tracked campus knowledge base.
2. Add retrieval tests for college-specific facts and source citations.
3. Add privacy controls and optional conversation export.
4. Expand accessibility and cross-browser voice testing.
5. Add monitoring and broader integration tests.
