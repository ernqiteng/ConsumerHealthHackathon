# Kuno

*Juno tells you what's wrong. Kuno gets it sorted.*

Consumer Health Hackathon — Encode Hub — July 25–26, 2026.

**🔴 Live demo:** [kuno-two.vercel.app](https://kuno-two.vercel.app)

---

## What this is

[Juno](https://junocompanion.com/) is a real AI health companion for chronic illness patients (150,000+ users) — it tracks symptoms, medication, and biometrics, detects flares, and preps a doctor-ready summary. But it stops at the edge of the app: it never calls the GP practice, never chases a stuck prescription, never books the appointment it just told you to get.

**Kuno is the step after Juno.** It's an AI agent that picks up exactly where Juno's tools stop and takes the real-world action — a real phone call, a real request — on the patient's behalf, on one shared loop:

```
NOTICE (Juno's data) → CHECK IN (Kuno) → ACT (Kuno) → CONFIRM (Kuno)
```

**The demo story:** Amara Chen has lupus and takes hydroxychloroquine. She's missed a few evening doses because an online reorder got blocked behind a "medication review" flag and she didn't have the energy to call about it. Kuno notices the pattern, checks in with her — in her own language — to find out why, and, once she agrees, places a real outbound phone call to her GP practice to sort it out: negotiating around her protected rest day, confirming the outcome, and showing her exactly what was said.

## The three real screens

This isn't a single mocked-up page — it's three separate, fully wired screens:

1. **Home (`/`)** — Juno-style dashboard: today's plan, a pacing week view, and (when Juno has flagged something Kuno hasn't yet acted on) an amber notice bar that's Kuno's own entry point. Backed by a real Supabase fetch on load and a **Realtime subscription** on the `actions` table, so a call finishing in another tab updates the screen live, with no refresh.
2. **Check-in (`/checkin`)** — a real streaming Claude Sonnet conversation (Vercel AI SDK, tool calls for `classify_barrier` / `handoff_to_juno`) that runs **in the patient's own language** (English or Chinese), with quick-reply chips, a typed fallback, an experimental "Talk with Kuno" voice-input mode (Web Speech API), and text-to-speech playback of Kuno's replies.
3. **Call (`/call/[actionId]`)** — the live call view: connects, shows Kuno actually calling the GP practice, streams the transcript as it happens, and reveals a plain-language confirmation summary once the call completes, with a retry path if a call fails.

## Feature highlights

- **Real outbound calling, not staged.** ElevenLabs Conversational AI over Twilio places a genuine phone call — the mock call-simulation path has been deleted entirely from this codebase; every call you see is real.
- **Claude does the pre-call reasoning, not the live talking.** Claude Haiku detects the missed-dose pattern and later summarizes the finished call; Claude Sonnet runs the check-in conversation and drafts the call brief (opening line, request, urgency wording, boundaries) injected into the ElevenLabs agent as dynamic variables. The live call itself is ElevenLabs' own conversational layer, driven by that brief.
- **Pacing-aware, every time.** Before a call is placed, `pickScheduleDate()` checks the patient's pacing schedule and picks the next open day; the agent can also make a live `check_pacing_window` tool call mid-conversation if the other side offers a different date.
- **Urgency never comes from Kuno.** `assertUrgencyFromJuno` is a runtime guard that throws if a drafted call brief's urgency wording doesn't trace back, verbatim, to Juno's own `urgency_signal`. Kuno relays, it never re-diagnoses.
- **Live transcript relay (stretch, opt-in).** A standalone Node service (`relay/`) forks the Twilio media stream for an in-progress call and transcribes it live via Deepgram, so the call screen can show the conversation as it happens rather than only at completion. Fully optional — the app works without it; see "Live-transcript relay" below.
- **Multilingual by design.** The check-in runs entirely in the patient's chosen language (`lib/languages.ts`); the clinic-facing call is unaffected.
- **Accessibility panel on every screen.** Adjustable font size and colour intensity, plus a read-aloud mode with text highlighting aimed at dyslexia support (`components/AccessibilityPanel.tsx`, `ReadAloudText.tsx`, `useReadAloud.ts`).
- **Guardrails enforced in code, not just prompts** — see below.

## Guardrails

From `lib/engine/guardrails.ts` and `app/api/checkin/route.ts`:

- **`assertLogisticsOnly`** — every action is checked against an explicit allowlist (`prescription_chase`, `appointment_booking`, `pharmacist_escalation`, `juno_handoff`); anything else is refused.
- **`assertUrgencyFromJuno`** — a call brief carrying Juno's urgency signal must use that exact word; anything that doesn't match is refused before the call is placed.
- **`containsClinicalContent`** — a regex net for clinical-sounding language (e.g. "you should see a doctor," "this sounds like X condition"), as a second layer behind prompting.
- **`handoff_to_juno` tool** — if a check-in surfaces anything emotionally or medically safety-relevant, the model is instructed to call this immediately instead of trying to help; it writes a `juno_handoff` action and stops.

## Architecture

```
app/
  page.tsx                    Home — real Supabase fetch + Realtime subscription on `actions`
  checkin/page.tsx            Check-in chat — streams from /api/checkin, multilingual, voice-input option
  call/[actionId]/page.tsx    Live call view + post-call transcript/summary
  api/
    checkin/route.ts          POST — streams the check-in conversation (Claude Sonnet, AI SDK), with the
                               patient's history prompt-cached
    act/route.ts               POST — called once the patient consents; drafts the call brief, checks
                               pacing, places the real outbound call, optionally starts the live-transcript
                               fork (via Next's after())
    actions/[id]/route.ts      GET  — polled by the call screen; resolves the call once ElevenLabs reports
                               done/failed, falls back to the relay's live_transcript column meanwhile
    patient/route.ts           GET  — the single seeded patient's real IDs (single-patient demo, no auth)
    pacing-window/route.ts     GET  — single-date pacing check, used by the ElevenLabs agent mid-call
    pacing-week/route.ts       GET  — whole-week pacing + actions, used by Home's TodaysPlanCard
    tts/route.ts                POST — text-to-speech for Kuno's check-in replies in voice mode
    elevenlabs/webhook/route.ts POST — post-call webhook (HMAC-verified), latency optimization on top of polling
lib/
  engine/                     the core Notice → Check in → Act → Confirm loop (framework-agnostic)
    notice.ts                  Claude Haiku missed-dose detection; Juno's flare data passed through as-is
    checkin.ts / checkin-prompt.ts   check-in system prompt + prompt-cached patient history block
    act.ts                     pickScheduleDate(), draftCallBrief() (Claude Sonnet), runAction() — places
                               the real call and writes the actions row
    confirm.ts                 turns a finished transcript into a plain-language summary (Claude Haiku)
    guardrails.ts               the logistics-only / urgency / clinical-content checks above
  elevenlabs.ts               ElevenLabs REST client — outbound call, conversation polling, TTS, transcript formatting
  liveTranscriptFork.ts       opt-in Twilio media-stream attach for the live-transcript relay
  languages.ts                supported check-in languages, translated openers/quick-replies
  useVoiceInput.ts / useElevenLabsSpeech.ts / useReadAloud.ts   speech-to-text, TTS playback, read-aloud hooks
  transcript.ts               shared transcript parsing between the call screen and the relay
  types.ts                    shared types — Patient, Flare, PacingDay, Action, NoticeResult, etc.
  supabase/                   Supabase client setup (admin + browser)
components/
  ForestIllustration, GamificationRow, KunoNoticeBar, TodaysPlanCard, BottomNav   Home screen
  TranscriptBubble, LiveCallView, ReadAloudText                                   check-in + call screens
  AccessibilityPanel, FontSizeControl, ColorIntensityControl                      accessibility, all screens
relay/                        standalone Node service (NOT part of the Next.js build/deploy) — forks a live
                               Twilio call and transcribes it via Deepgram; see "Live-transcript relay" below
supabase/
  migrations/                 0001_schema.sql … 0005_add_live_transcript.sql
  seed.sql                    seeds the demo patient, Amara Chen (see below)
  functions/                  Edge Functions
scripts/                       standalone smoke tests, one per engine step
```

## Data model

`patients`, `symptom_logs`, `medication_logs`, `flares`, `pacing_schedule`, `providers`, `actions` — full definitions in `supabase/migrations/0001_schema.sql`, with RLS in `0002`, a `conversation_id` column added in `0003`, `patients.date_of_birth` in `0004` (receptionists verify identity by name + DOB on a real call), and `actions.live_transcript` in `0005` for the relay.

`supabase/seed.sql` seeds the exact demo story `calls.md` scripts: **Amara Chen**, DOB 14 March 1994, lupus, on hydroxychloroquine — 3 deliberately missed evening doses in the last 5 days (against a fully-adherent vitamin D control, so the missed-dose detector is provably reading real data), one flare, and a pacing schedule where the next Wednesday is protected and the following Thursday is open — matching the call script where the receptionist offers Wednesday and Kuno steers to Thursday instead.

## Tech stack

Next.js 16 (App Router, React 19) · Supabase (Postgres, RLS, Realtime, Edge Functions) · Anthropic Claude (Sonnet + Haiku) · ElevenLabs Conversational AI · Twilio · Deepgram (live-transcript relay only) · Tailwind CSS · Vercel

## Getting started

**Prerequisites:** Node 20.6+ (for `--env-file` support), a Supabase project, Anthropic/ElevenLabs/Twilio API keys.

```bash
npm install
```

Create `.env.local` in the repo root (never commit it):

```
ANTHROPIC_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
ELEVENLABS_PHONE_NUMBER_ID=
ELEVENLABS_WEBHOOK_SECRET=      # optional — polling works without it, see docs/elevenlabs.md
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=                    # direct Postgres connection string, needed only for `npm run reseed`
DEMO_RECEIVING_NUMBER=            # your own verified UK number, E.164 format
```

Ask a teammate for real values, or see [`docs/elevenlabs.md`](docs/elevenlabs.md) for how to stand up a fresh ElevenLabs account (agent persona, dynamic variables, tools, webhook) from scratch if the shared one runs out of credits.

Apply the schema — run each file in `supabase/migrations/` in order (`0001` → `0005`), via the SQL Editor or `psql "$DATABASE_URL" -f supabase/migrations/000X_*.sql` — then seed the demo patient:

```bash
npm run reseed      # truncates and reseeds Amara Chen, dated relative to "now" so it never goes stale
npm run dev          # start the app at http://localhost:3000
npm run lint           # eslint
npm run build           # production build
```

### Testing the engine directly

Every `scripts/*.ts` file is a standalone smoke test for one piece of the engine. **Always run them with Node's native `--env-file` flag, never a `dotenv` import** — importing `dotenv` in a script that also imports a `lib/engine/*` module races against that module's top-level client construction and produces an authentication error unrelated to your actual key (full explanation in `docs/ai.md`). Most scripts are Claude-only; a few place real phone calls, so check the header comment first.

```bash
npx tsx --env-file=.env.local scripts/smoke-anthropic.ts
npx tsx --env-file=.env.local scripts/test-engine.ts
npx tsx --env-file=.env.local scripts/test-guardrails.ts
```

### Live-transcript relay (optional)

`relay/` is a standalone Node service, deliberately **not** part of the Next.js build or Vercel deploy — it forks an in-progress Twilio call's media stream and transcribes it live via Deepgram, writing to `actions.live_transcript` so the call screen can show the conversation as it happens instead of only at completion. It's opt-in: the main app works fully without it, and only activates if `LIVE_TRANSCRIPT_WSS_URL` is set.

```bash
cd relay
npm install
npm start            # needs its own copy of the root .env.local, plus DEEPGRAM_API_KEY and RELAY_PORT
```

## Known limitations

- **Voice input is unverified against a real microphone.** The UI, routing, and typed-input fallback are confirmed working; actual speech-to-text accuracy hasn't been tested with a live mic yet.
- **No way to reopen a past call's transcript from Home** once you navigate away — the detailed transcript view only exists right after a call, at `/call/[actionId]`.
- **No language switcher in the UI** — the check-in language is set via a `?lang=` URL param (`en` or `zh`); there's no in-app control to change it.
- **The ElevenLabs webhook signature scheme, while implemented, only matters if `ELEVENLABS_WEBHOOK_SECRET` is set** — polling (`/api/actions/[id]`) is the primary, always-on path either way.

The current, authoritative task list — in priority order — lives in **[`todo.md`](todo.md)**.

## Sponsor tools, and why each one is actually load-bearing

- **Anthropic (Claude)** — every reasoning step Kuno owns: missed-dose detection (Haiku), check-in conversation and call-brief drafting (Sonnet), transcript summarization (Haiku), all via tool use/function calling rather than free-text parsing, with prompt caching on the patient history block.
- **ElevenLabs** — the check-in text-to-speech, the `check_pacing_window` mid-call tool, and the actual outbound call itself (Twilio-backed).
- **Supabase** — patient/medication/flare/pacing/action data, with RLS and a live Realtime subscription driving Home's updates.
- **Vercel/Next.js** — the whole app shell, streamed via the AI SDK, deployed at [kuno-two.vercel.app](https://kuno-two.vercel.app).

Full brief, sponsor-track depth notes, and success criteria: [`docs/description.md`](docs/description.md).

## Everything else

Background, the original brief, the build plan, and per-workstream task breakdowns all live in **[`docs/`](docs/)**:

| File | What it is |
|---|---|
| [`docs/description.md`](docs/description.md) | The original project brief — problem, product, sponsor tracks, success criteria |
| [`docs/implementation.md`](docs/implementation.md) | The master phased build plan |
| [`docs/mvp.md`](docs/mvp.md) | The MVP build phases behind the current backend |
| [`docs/ui-brief-v2.md`](docs/ui-brief-v2.md) | The UI brief the current three-screen rebuild (Home/Check-in/Call) was built against |
| [`docs/tasks-backend-data.md`](docs/tasks-backend-data.md) | Workstream A (Supabase) task breakdown |
| [`docs/tasks-ai-voice.md`](docs/tasks-ai-voice.md) | Workstream B (Claude engine + ElevenLabs/Twilio) task breakdown |
| [`docs/tasks-frontend-ux.md`](docs/tasks-frontend-ux.md) | Workstream C (dashboard UI) task breakdown |
| [`docs/ai.md`](docs/ai.md) | Step-by-step build log for Workstream B, with every real bug found and how it was fixed |
| [`docs/elevenlabs.md`](docs/elevenlabs.md) | How to switch the ElevenLabs account (keys, agent config, tool, webhook) if we run out of credits |
| [`docs/fix.md`](docs/fix.md) | Corrections to the original plan docs, found during the build |
| [`live-transcript-plan.md`](live-transcript-plan.md) | Design + phased build record for the Twilio/Deepgram live-transcript relay |
| [`calls.md`](calls.md) | The exact scripted call the demo seed data (`supabase/seed.sql`) is built to match |
| [`docs/p2&3.md`](docs/p2%263.md) | Phase-by-phase record of the screens 2 & 3 (check-in, call) rebuild |
| [`docs/todo2.md`](docs/todo2.md), [`docs/todo-2026-07-26.md`](docs/todo-2026-07-26.md) | Earlier intermediate to-do lists, superseded by the root `todo.md` |

## License

MIT — see [`LICENSE`](LICENSE).
