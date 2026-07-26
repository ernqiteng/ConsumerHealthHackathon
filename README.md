# Kuno

*Juno tells you what's wrong. Kuno gets it sorted.*

Consumer Health Hackathon — Encode Hub — July 25–26, 2026.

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
