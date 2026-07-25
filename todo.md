# Your to-do list — everything that needs YOU specifically

Everything in `tasks-ai-voice.md` Steps 0–17 that could be built and tested by code is done (25 commits, all passing). Everything below is stuff only you (or a teammate, or a dashboard) can do — I can't do any of it myself. Roughly in priority order.

---

## 1. Git — push your work
7 commits are sitting locally, not yet on `origin/ayo`. Your team can't see any of today's progress until this happens.
```bash
git push
```

---

## 2. Decide how to handle the real-call blocker (Step 11)
Twilio places the call cleanly, but ElevenLabs never joins it ("No answer" despite a real 13-second answered call) — very likely the Twilio trial-account disclaimer interfering with ElevenLabs' answer-detection window. You chose to park this and use the widget instead, but the widget itself hasn't actually been tested yet. Pick one:

- **Test the ElevenLabs browser widget yourself** — dashboard → your Kuno agent → test widget. If this works, it likely also unblocks Step 16b and Step 17's live testing (they don't need Twilio specifically, just a completing conversation).
- **Upgrade the Twilio account out of trial** (removes the forced disclaimer, the most likely actual fix) — costs a small amount, your call given the £10.36 trial credit already sitting there.
- Live with real telephony not working and lean on the documented Fallback 2 (widget) / Fallback 3 (recorded clip) for the actual demo.

**This blocks:** Step 11 itself, a full live Flow 1/Flow 2 demo run, Step 18 (rehearsals).

---

## 3. Fix the ElevenLabs agent's actual configuration
Found by inspecting the live agent via API — two real gaps, neither touched by my code changes since editing the live agent wasn't something I should do without your sign-off:

- **The system prompt is still the generic default** (`"You are a helpful assistant."`) — only `first_message: "Hi I am Kuno"` carries any Kuno identity at all. The real persona (introduces itself, states the logistics-only goal, deflects clinical questions — see `tasks-ai-voice.md` B2 or `ai.md` Step 8's persona notes) needs to actually be pasted into the agent's prompt field in the ElevenLabs dashboard.
- **The agent runs on `gemini-2.5-flash`**, not Claude, for its live conversational layer. This isn't necessarily wrong (the project's own design has Claude do only the *pre-call* reasoning — which is genuinely true and verified in this codebase — while ElevenLabs' own layer drives the live call), but it's a decision the team should make deliberately, not discover during judge Q&A about "is this all Claude?" Confirm this is intentional, or switch it.

I can make both of these edits via the ElevenLabs API myself if you'd rather — just say so.

---

## 4. Deploy to Vercel
Needed for two things specifically:
- **Step 16b** — attaching the `check_pacing_window` tool to the live agent needs a real public URL; `localhost` is unreachable from ElevenLabs' servers. (The tool's schema is already confirmed correct via a safe non-destructive probe — see `ai.md` Step 16b — just needs the real URL swapped in.)
- **Step 17** — the post-call webhook needs a public URL for ElevenLabs to actually deliver to.

Env vars from `.env.local` need to go into Vercel's project settings — all of them, plus the one below.

---

## 5. Register the post-call webhook in the ElevenLabs dashboard, once deployed
- Point it at `https://<your-deployed-url>/api/elevenlabs/webhook`.
- Find the actual webhook signing secret ElevenLabs gives you and set it as `ELEVENLABS_WEBHOOK_SECRET` in `.env.local` / Vercel. **Important:** the signature-verification code I wrote is explicitly flagged as unverified (a common HMAC pattern, not confirmed against ElevenLabs' real scheme — there was no safe way to test this without a live delivery). Check the header name and algorithm against whatever the dashboard/docs actually show when you get there, and fix `verifySignature` in `app/api/elevenlabs/webhook/route.ts` if it doesn't match.
- Until this is set, the webhook silently skips signature checking (fine for dev, not fine to ship as-is).

---

## 6. Coordinate with Workstream A (Supabase)
- **Seed data still doesn't exist** — every engine test in this session created and deleted its own temporary patient because there's nothing real to test against yet. The whole system works, but nobody's actually seen it run against the real Maya Chen patient.
- Flag to A: the `actions.conversation_id` column was missing from the live schema and I had you add it directly (`alter table actions add column conversation_id text;`) — make sure this lands in A's actual migration file too, or it'll look like it was never part of the plan.

---

## 7. Coordinate with Workstream C (frontend)
- The Next.js app was scaffolded by me this session (previously nobody had run `create-next-app` yet) — make sure C pulls this before starting their own work, rather than re-scaffolding and conflicting.
- `/api/checkin` streams via the Vercel AI SDK's `toUIMessageStreamResponse()` — confirm this is genuinely what C's `useChat` integration expects on their end; I verified the server side works correctly, not the actual frontend wiring.

---

## 8. Once real calling works: rehearsals (Step 18)
- Decide who plays the receptionist and get their number verified in Twilio.
- Full rehearsal call, genuinely improvised on their end.
- Record the cleanest run as the Fallback 3 backup clip.
- Practice narrating the Twilio trial disclaimer line, if still on trial.

---

## Not blocking you — for awareness only
- `DEMO_RECEIVING_NUMBER` is currently your own number (`+447887806001`), used for testing. Confirm this is still right closer to demo day, or update it.
- Voice Design for a distinct Kuno voice (`ai.md` Step 2) — small polish item, not confirmed either way from what I could see.
