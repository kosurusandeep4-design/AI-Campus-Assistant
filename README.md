# AI Campus Assistant

An AI-powered companion for students. The current version provides a chat interface, text-to-speech, browser-based voice input, and a Gemini-powered API.

## Current capabilities

- Ask student and study-related questions.
- Receive answers from Gemini through a server-side API.
- Use browser speech recognition where supported.
- Listen to answers using browser text-to-speech.
- Use a health endpoint for deployment monitoring.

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

The application can start without a Gemini key so that the homepage and health check remain available. Chat requests return a configuration message until the key is set.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For AI chat | Server-side Google AI Studio API key |
| `GEMINI_MODEL` | No | Model ID; defaults to `gemini-3.5-flash-lite` |
| `PORT` | No | Port; defaults to `3000` locally |
| `NODE_ENV` | No | Runtime environment |

Never commit `.env` or expose the API key in frontend files.

## Tests

Run the built-in Node.js test suite:

```bash
npm test
```

The tests cover the health endpoint, static homepage, chat validation, missing AI configuration, and the AI response contract. They use a fake AI client and do not consume Gemini quota.

## Deploy on Render

This repository includes a `render.yaml` blueprint for a free Render web service.

1. Open [Render](https://render.com/) and connect your GitHub account.
2. Create a new Blueprint and select this repository.
3. Confirm the service uses the `feature/production-readiness` branch.
4. Add `GEMINI_API_KEY` as a secret environment variable in the Render dashboard.
5. Deploy and wait for the health check to pass.
6. Open the `onrender.com` URL shown by Render.

Render free web services can sleep after inactivity and may take time to wake. Free hosting is suitable for a demo, not a guaranteed always-on production service.

## Security notes

- API credentials stay on the server.
- Request bodies are size-limited.
- Chat questions have a character limit.
- The chat endpoint has a basic in-memory per-IP rate limit.
- Student questions and provider responses are not written to application logs.
- The rate limiter is per instance and resets when the service restarts; use a shared store if the application later scales to multiple instances.

## Product roadmap

1. Establish reliable API, deployment, and test foundations.
2. Improve the student experience and responsive interface.
3. Add verified campus-specific knowledge instead of invented college facts.
4. Improve voice interaction, accessibility, and failure recovery.
5. Add monitoring and broader integration tests.