# Kuno

*Juno tells you what's wrong. Kuno gets it sorted.*

Consumer Health Hackathon — Encode Hub — July 25–26, 2026.

**Live demo:** [kuno-two.vercel.app](https://kuno-two.vercel.app)

## Running it locally

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Set up `.env.local`** in the project root with:
   ```
   ANTHROPIC_API_KEY=
   ELEVENLABS_API_KEY=
   ELEVENLABS_AGENT_ID=
   ELEVENLABS_PHONE_NUMBER_ID=
   ELEVENLABS_WEBHOOK_SECRET=
   TWILIO_ACCOUNT_SID=
   TWILIO_AUTH_TOKEN=
   TWILIO_PHONE_NUMBER=
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   DATABASE_URL=
   DEMO_RECEIVING_NUMBER=
   ```
   Ask a teammate for the real values, or see `docs/elevenlabs.md` for how to stand up a fresh ElevenLabs account if the shared one runs out of credits.

3. **Apply the database schema** — run each file in `supabase/migrations/` in order (`0001` → `0004`) against your Supabase project, either via the SQL Editor or `psql "$DATABASE_URL" -f supabase/migrations/000X_*.sql`.

4. **Seed demo data**
   ```bash
   npm run reseed
   ```
   Safe to re-run any time — it truncates and reseeds the single demo patient (Amara Chen) fresh, dated relative to "now" so nothing goes stale.

5. **Start the dev server**
   ```bash
   npm run dev
   ```
   Open [localhost:3000](http://localhost:3000).

Other useful commands: `npm run build` (production build), `npm run lint`. One-off engine/guardrail checks live in `scripts/` — see `docs/ai.md` for what each one verifies and how to run it (most are Claude-only, a few place real phone calls, so check the header comment before running one).

## Start here

**[`todo.md`](todo.md)** — the current, up-to-date list of what's left to do. If you're picking up work on this project, start there, not in `docs/`.

## Everything else

Background, the original brief, the build plan, and per-workstream task breakdowns all live in **[`docs/`](docs/)**:

| File | What it is |
|---|---|
| [`docs/description.md`](docs/description.md) | The original project brief — problem, product, sponsor tracks, success criteria |
| [`docs/implementation.md`](docs/implementation.md) | The master phased build plan |
| [`docs/tasks-backend-data.md`](docs/tasks-backend-data.md) | Workstream A (Supabase) task breakdown |
| [`docs/tasks-ai-voice.md`](docs/tasks-ai-voice.md) | Workstream B (Claude engine + ElevenLabs/Twilio) task breakdown |
| [`docs/tasks-frontend-ux.md`](docs/tasks-frontend-ux.md) | Workstream C (dashboard UI) task breakdown |
| [`docs/ai.md`](docs/ai.md) | Step-by-step build log for Workstream B, with every real bug found and how it was fixed |
| [`docs/elevenlabs.md`](docs/elevenlabs.md) | How to switch the ElevenLabs account (keys needed, agent prompt, tool, webhook) if we run out of credits |
| [`docs/fix.md`](docs/fix.md) | Corrections to the original plan docs, found during the build |
| [`docs/todo2.md`](docs/todo2.md) | An earlier intermediate to-do list, superseded by the root `todo.md` |

## Stack

Next.js (App Router) · Supabase (Postgres, RLS, Realtime, Edge Functions) · Anthropic Claude (Sonnet + Haiku) · ElevenLabs Conversational AI · Twilio
