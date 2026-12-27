# CampusAI — Your smarter campus companion

CampusAI is a student-focused AI workspace for learning, study planning, exam preparation, writing, coding, productivity and career readiness. It combines a general-purpose Gemini assistant with a curated, source-linked knowledge snapshot for Vignan's Institute of Information Technology (VIIT).

## Live application

**Production:** https://ai-campus-assistant-u8mh.onrender.com

The production web service currently runs on Render's free plan. Free instances may sleep after inactivity and take time to wake; this is suitable for a demo, not guaranteed always-on hosting.

## Features

- **3D welcome and sign-in experience:** animated CSS-based visual design with reduced-motion support and no 3D runtime dependency.
- **Authentication:** email sign-in, account creation, password recovery, Google sign-in and guest access through Supabase Auth.
- **AI chat:** general-purpose responses powered by Gemini, with recent conversation context for natural follow-ups.
- **Campus knowledge:** locally retrieved VIIT facts with links to the official pages used as sources. Unsupported or changing facts are not invented.
- **Optional live search:** when configured, Firecrawl search results can be supplied as untrusted reference material and returned as source links.
- **Conversation management:** create, search, rename, reopen, delete, export and import conversations.
- **Cloud history:** account conversations automatically sync to Supabase; a regular account can access its history from another browser or device. Guest history is tied to that anonymous guest session and should be treated as device/browser-specific.
- **Voice:** browser speech recognition where supported and optional spoken responses.
- **Student companion toolkit:** AI study tutoring, interactive one-question-at-a-time quizzes, local PDF/text note extraction with AI summaries and flashcards, a private study planner, campus-information shortcuts and a learning-activity snapshot.
- **Private study planning:** planner tasks and learning activity are stored in browser local storage under an account-scoped key; study documents are extracted locally and are sent to the AI only after the student chooses to review them.
- **Responsive workspace:** mobile navigation, keyboard-friendly controls, accessible status messages and reduced-motion support.

## Architecture

```text
Browser
  ├─ Supabase Auth (email, Google, anonymous guest)
  ├─ Local conversation cache + export/import
  └─ Express API (Bearer access token)
       ├─ Supabase Auth: validate the access token
       ├─ Gemini: generate general-purpose answers
       ├─ Optional Firecrawl: live web search
       └─ Local VIIT knowledge JSON: curated campus answers

Supabase Database
  ├─ conversations
  ├─ messages
  └─ shared_conversations
       └─ Row Level Security limits private rows to their owner
```

The browser sends the current Supabase access token with chat requests. The server verifies it with Supabase Auth before using the AI provider. Gemini provider-side conversation storage is disabled; CampusAI manages chat history in the browser and, for authenticated sessions, in Supabase.

## Official VIIT campus knowledge

The curated snapshot is based on public pages from [Vignan's Institute of Information Technology](https://vignaniit.edu.in/), including institution overview, academic infrastructure, programmes, hostels, transport, IT infrastructure, library resources, sports, student clubs and administration contacts.

- Source data: `data/college-knowledge.json`
- Retrieval and answer formatting: `knowledge.js`
- Last reviewed: **2026-12-27**

This is a reviewed snapshot, **not a live website crawler**. College pages can change, so the data and source links should be checked periodically. Fees, current admission notices, exam timetables, attendance rules, live bus availability and other unsupported or changing facts are not guessed. CampusAI should direct students to the official site when it cannot verify an answer.

The assistant distinguishes Vignan's VIIT in Visakhapatnam from Vishwakarma Institute of Information Technology in Pune.

## Requirements

- Node.js 22 or later
- npm
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)
- The configured Supabase project for authentication and cloud history

## Run locally

1. Clone this repository.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env`.
4. Add your Gemini API key to `.env`.
5. Start the server:

   ```bash
   npm start
   ```

6. Open [http://localhost:3000](http://localhost:3000).

The server can start without a Gemini key so the welcome page and `/health` endpoint remain available. General AI chat requests return a configuration error until the key is set. Curated campus answers do not require a Gemini key.

The included frontend and backend default to the CampusAI Supabase project. If you use a different Supabase project, update the public Supabase URL and publishable-key constants in `public/script.js` as well as the server-side `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` environment variables. Never put a Supabase secret/service-role key in browser code.

## Configuration

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | For general AI chat | Server-side Google AI Studio API key |
| `GEMINI_MODEL` | No | Gemini model ID; defaults to `gemini-3.5-flash-lite` |
| `SUPABASE_URL` | No | Server-side Supabase project URL; defaults to the CampusAI project |
| `SUPABASE_PUBLISHABLE_KEY` | No | Public Supabase publishable key; defaults to the CampusAI project key |
| `FIRECRAWL_API_KEY` | For authenticated live search | Optional Firecrawl API key for live web search |
| `PORT` | No | Port; defaults to `3000` locally; Render sets it automatically |
| `NODE_ENV` | No | Runtime environment |

Keep `.env` out of version control. Never commit Gemini or Firecrawl API keys, Supabase secret keys, OAuth client secrets or other credentials. A publishable Supabase key is intended for public clients; database access must still be protected by RLS.

### Supabase authentication setup

For a separately configured Supabase project:

1. Enable email authentication and anonymous sign-ins.
2. Configure Google as an OAuth provider if Google sign-in is required.
3. Add the app's deployed URL and local development URL to the Supabase Auth redirect allow-list.
4. In Google Cloud, add the app URL as an authorized JavaScript origin and the Supabase callback URL as an authorized redirect URI.
5. Keep the Google OAuth client secret in Supabase provider settings, never in this repository.

Supabase dashboard: [Auth providers](https://supabase.com/dashboard/project/nrchzmaolpgghuivpuul/auth/providers) · [URL configuration](https://supabase.com/dashboard/project/nrchzmaolpgghuivpuul/auth/url-configuration)

## Tests

Run the built-in Node.js test suite:

```bash
npm test
```

The tests use fake AI and authentication clients, so they do not consume Gemini quota or require a live user account. Coverage includes:
- Student companion asset wiring, tool availability, account-scoped local planner storage and local-first notes extraction.

- Health endpoint, homepage delivery and security headers.
- Content Security Policy and the external-script-only welcome interaction.
- Supabase access-token validation, missing/invalid tokens and service outages.
- Per-IP and per-account rate limits.
- Request validation, conversation context and AI response handling.
- Curated campus retrieval, institution disambiguation and unknown-fact safeguards.
- Live-search URL filtering and source handling.

GitHub Actions runs dependency installation, frontend JavaScript syntax checks and the test suite on changes.

## Deploy on Render

The repository includes a `render.yaml` Blueprint for a free Node.js web service.

The existing production service is configured to auto-deploy from **`feature/production-readiness`**. The GitHub default branch is **`main`**; merging into `main` alone does not update the current Render service. To release an application change, merge the approved change into the Render-tracked branch and wait for the deploy to reach **Live**.

1. Connect the repository in [Render](https://render.com/).
2. Configure `GEMINI_API_KEY` as a secret environment variable.
3. Confirm the service uses `npm ci`, `npm start` and the `/health` health-check path.
4. Wait for the deployment to become live and verify the application.

The current production service: [Open CampusAI](https://ai-campus-assistant-u8mh.onrender.com) · [Render dashboard](https://dashboard.render.com/web/srv-dco7du4ipgvc73eia78g).

## Security and reliability

- Every `/api/chat` request requires a valid Supabase Auth access token, including anonymous guest sessions.
- The server validates tokens with Supabase Auth before invoking Gemini.
- Private conversation and message rows are protected by owner-based Row Level Security policies. Guest sessions use Supabase's `authenticated` role too, but each row is restricted to the matching `auth.uid()`; do not weaken these owner checks to silence generic anonymous-access warnings.
- Shared-conversation rows cannot be enumerated by anonymous clients. Public links are resolved through the narrow `get_shared_conversation(p_share_token)` RPC, which returns only the active, unexpired snapshot matching the supplied high-entropy token. Direct anonymous table SELECT is revoked; owners retain access to their own share records.
- The share lookup RPC is intentionally `SECURITY DEFINER` so public link visitors can retrieve a snapshot without direct table access. It uses an empty `search_path`, fully qualified table references, returns no token metadata, and grants execution to `anon`, `authenticated`, and `service_role` (not `PUBLIC`). Supabase's generic SECURITY DEFINER advisor warning is expected for this capability-link design and should be reviewed if the sharing model changes.
- Client table grants follow least privilege: conversations and messages allow only SELECT/INSERT/UPDATE/DELETE to `authenticated`; shared-conversation records allow only SELECT/INSERT. Client roles cannot TRUNCATE tables, create triggers, or add references. Share-link insert/update policies also verify that the referenced conversation belongs to the same owner.
- New tables and sequences created by the `postgres` migration role in `public` no longer receive automatic client-role grants. New functions created by that role no longer inherit PostgreSQL's default `PUBLIC EXECUTE` grant or the explicit `anon`/`authenticated` defaults. New API objects must receive explicit, reviewed grants. This hardening is scoped to the `postgres` migration role; Supabase-managed objects created by other roles retain their platform-managed defaults.
- Supabase-managed Realtime tables are not modified by the app's schema migrations.
- Supabase's leaked-password-protection feature is available on Pro and above, so it remains disabled to preserve CampusAI's Free plan; do not upgrade the project just to clear this advisor warning. The app currently enforces an 8-character minimum in its sign-up UI, but the Supabase Auth server-side minimum should also be checked/set to at least 8 in [Email provider settings](https://supabase.com/dashboard/project/nrchzmaolpgghuivpuul/auth/providers?provider=Email).
- API credentials remain server-side. The browser uses only the Supabase publishable key.
- Request bodies and question lengths are limited.
- Chat requests are rate-limited per IP and per authenticated account. The in-memory limiter resets on restart and is per instance; use a shared store before scaling to multiple instances.
- The app avoids logging student prompts, credentials and raw provider responses.
- Recent chat context is bounded before being sent to Gemini; provider-side conversation storage is disabled.
- The content security policy blocks inline scripts; frontend interactions live in external scripts.

## Current follow-up work

- Complete a real cross-browser history-sync check with the same non-guest account.
- Live-test email sign-in, account creation and password recovery.
- Complete hands-on mobile, keyboard and screen-reader checks across physical devices and browsers.
- Periodically review official VIIT source pages and refresh the curated snapshot when facts change.
- Expand automated frontend and Supabase integration coverage without introducing paid dependencies.

## Free-service approach

The application code and current dependencies do not require a paid subscription to run locally. Render, Gemini, Supabase and optional Firecrawl quotas, availability and free-tier limits are controlled by their providers and can change. Check current provider terms before relying on a free quota; no free-tier allowance is guaranteed indefinitely.
