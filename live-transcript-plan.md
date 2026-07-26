# Live call transcript — implementation plan (branch: `live-transcript`)

Goal: genuinely live, per-turn transcript bubbles on `/call/[actionId]` while
the receptionist call is in progress — for free, without ElevenLabs'
enterprise-only monitor WebSocket.

Established facts this plan is built on (all verified in this repo, not
assumed):
- ElevenLabs' REST endpoint returns an **empty transcript for the entire
  duration of a live call** — re-confirmed on 26 Jul with a per-3s poll over a
  full real call (20 consecutive checks, `live_transcript_len: 0` throughout,
  full transcript appearing only at `completed`). Their real-time monitor
  WebSocket (`/v1/convai/conversations/{id}/monitor`) exists but is
  enterprise-plan only.
- The UI is already finished for this feature. `LiveCallView` polls
  `/api/actions/[id]` every 2.5s, renders `live_transcript` lines through
  `parseTranscriptLine` ("Speaker: text" → left/right bubbles with labels +
  auto-scroll). If the API starts returning non-empty `live_transcript`
  mid-call, **zero UI changes are needed** — that's the whole reason the
  integration below targets that exact field.
- Twilio can attach a **media stream fork to an already-in-progress call**
  (`POST /2010-04-01/Accounts/{sid}/Calls/{callSid}/Streams.json` with a
  `Url=wss://...`). This is the load-bearing trick: the receptionist call is
  still placed by ElevenLabs' native integration, completely untouched — we
  only *listen* to the Twilio leg after the fact.
- We already hold working `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN` (used
  earlier this session to hang up a stray call via the same REST API).

## Architecture

```
ElevenLabs native outbound call  ──────────────  (unchanged, sacred)
        │ response: { conversation_id, callSid }
        ▼
runAction() ──(new, additive, fire-and-forget)──▶ Twilio REST:
                                                  start Stream on callSid
                                                        │
                                        wss frames (mulaw 8kHz, 2 tracks)
                                                        ▼
                                            relay server (new, tiny)
                                          ┌─────────────────────────┐
                                          │ track "outbound" → Kuno │──▶ Deepgram live STT (conn A)
                                          │ track "inbound" → Recep.│──▶ Deepgram live STT (conn B)
                                          └─────────────────────────┘
                                                        │ final transcripts
                                                        ▼
                                     Supabase: append to actions.live_transcript
                                                        │
                            /api/actions/[id] (returns it when ElevenLabs' is empty)
                                                        │
                                    LiveCallView — already renders it, no changes
```

Two Deepgram connections (one per Twilio track) means speaker labels are
**structural**, not guessed — no diarization, no misattribution. Deepgram's
streaming API natively accepts `encoding=mulaw&sample_rate=8000` (exactly
what Twilio sends) and the $200 signup credit dwarfs a hackathon's usage.
The call is English-only (receptionist side), so no multilingual STT concerns.

ElevenLabs' own end-of-call transcript **remains the authoritative record** —
`confirmAction`/`confirmation_transcript`/`summary` are untouched. The forked
transcript is display-only, live-only, and is superseded the moment the real
one lands.

## Invariants (non-negotiable, checked at every phase)

1. The ElevenLabs agent (prompt, tools, first_message, LLM settings) is not
   touched. At all.
2. The call-placement request (`POST /convai/twilio/outbound-call` body) is
   not changed. The only edit near it: capturing `callSid` from the response
   we already receive and throw away.
3. Every new step **fails open**: if the fork request, relay, or Deepgram
   dies, the call proceeds exactly as today and the UI falls back to the
   current "transcript appears when finished" behavior automatically (that's
   just what an empty `live_transcript` already does).
4. `main` is untouched; all work stays on `live-transcript` until told
   otherwise.

---

## Phase 0 — Probes (no product code, ~30 min)

- **0a. Confirm `callSid` in the outbound-call response.** ElevenLabs' docs
  say the response includes it; our code currently discards everything but
  `conversation_id` (`lib/elevenlabs.ts:43-50`). Verify by logging the full
  response body on the next test call — or without any call, by checking
  their current API reference. Fallback if absent: look up the in-progress
  call via Twilio REST (`Calls.json?Status=in-progress&To=<provider number>`)
  — proven to work earlier this session.
- **0b. Deepgram account.** Sign up (free, $200 credit, no card), grab an API
  key into `.env.local` as `DEEPGRAM_API_KEY`. Sanity-test their streaming
  endpoint with any short mulaw/8k sample via a 20-line script.
- **0c. Confirm live-call stream attach works on our Twilio account.** During
  the next real test call, fire the `Streams.json` POST at the live callSid
  pointing at a throwaway local ws server via ngrok; confirm "start"/"media"
  JSON frames arrive. Also record ~10s of frames to a file — that becomes the
  replay fixture for Phase 1, so the relay can be developed **without placing
  further calls**.
- **Gate:** all three confirmed → proceed. If 0c fails on account
  limitations, stop and reassess (that's the one probe without a workaround).

## Phase 1 — Relay server (standalone, `relay/` in this repo)

- Small Node script (`relay/server.mjs`, `ws` + `@deepgram/sdk` +
  `@supabase/supabase-js` — its own `package.json`, **not** part of the Next
  build or Vercel deploy).
- Handles Twilio Media Stream protocol: `start` event (carries `callSid` +
  `customParameters` — we pass `action_id` there), `media` events (base64
  mulaw frames tagged `inbound`/`outbound`), `stop`.
- Opens two Deepgram live connections per call, `encoding=mulaw`,
  `sample_rate=8000`, `interim_results=false` (final-only keeps the DB writes
  simple; interims can be a later polish). On each final result, append
  `"Kuno: ..."` / `"Receptionist: ..."` to the action row (Phase 2 column)
  via the service-role client. Single writer per call — no race handling
  needed beyond appending in arrival order.
- **Track→speaker mapping must be verified, not assumed** (Twilio's
  inbound = audio *from* the remote party i.e. receptionist, outbound = audio
  Twilio plays *to* them i.e. Kuno — but confirm against the Phase 0c fixture
  where we know who said what).
- **Test:** replay the Phase 0c fixture through the relay locally; assert the
  DB column fills with correctly-attributed, correctly-ordered lines. No
  phone calls needed for this whole phase.

## Phase 2 — Storage + API fallback

- Migration `0005_add_live_transcript.sql`:
  `alter table actions add column if not exists live_transcript text not null default '';`
- `app/api/actions/[id]/route.ts`: while status is `calling`, return
  ElevenLabs' formatted transcript if non-empty (today's behavior, and the
  right priority if they ever un-gate it), **else** the DB column. Same
  response field name — this is why the UI needs nothing.
- **Test:** hand-write lines into the column for a fake `calling` row; hit
  the endpoint; confirm they come through; confirm a `completed` row still
  returns `confirmation_transcript` untouched.

## Phase 3 — Wire-up (the only edit near protected code)

- `lib/elevenlabs.ts`: `placeOutboundCall` also returns `callSid` (additive).
- New `lib/liveTranscriptFork.ts`: `startFork(callSid, actionId)` → one
  Twilio REST POST (`Url` = relay wss + `Parameter` name/value for
  `action_id`, `Track=both_tracks`). Reads a `LIVE_TRANSCRIPT_WSS_URL` env
  var; **if unset, does nothing** — the feature is opt-in per environment.
- `lib/engine/act.ts` (`runAction`): after the call is placed and the row
  updated to `calling`, `startFork(...)` wrapped in try/catch with a logged
  warning — a fork failure must never touch the call or the row.
- **Test:** with `LIVE_TRANSCRIPT_WSS_URL` unset, a full (mocked-at-the-
  Twilio-boundary or real) run behaves byte-identically to today.

## Phase 4 — End-to-end with a real call

- Relay running locally + ngrok tunnel (free tier, one command) →
  `LIVE_TRANSCRIPT_WSS_URL=wss://<ngrok-id>.ngrok.io` in `.env.local`.
- One real receptionist call from the UI. Watch `/call/[actionId]`: bubbles
  should appear **mid-call**, correctly attributed, auto-scrolling. At
  completion, ElevenLabs' authoritative transcript takes over seamlessly
  (wording may differ slightly from Deepgram's — that's fine and expected;
  the completed view always shows ElevenLabs' version).
- Also verify the failure path live: kill the relay mid-call on a second
  test → UI degrades to today's behavior, call unaffected.

## Phase 5 — Demo hardening + deploy story

- Deployed Vercel app + relay: the relay can't run on Vercel (no persistent
  websockets). Demo setup = relay + ngrok on the demo laptop (which is
  already running things), `LIVE_TRANSCRIPT_WSS_URL` set in Vercel env. A
  free Railway/Render service is the stretch alternative if a
  laptop-independent deploy is wanted.
- Pre-demo checklist addition: start relay + ngrok before the demo, or
  consciously unset the env var and fall back to reveal-at-end (which is
  already rehearsed and honest).
- Security note (accepted hackathon shortcut, documented): the relay
  validates the `start` event's `callSid`/`action_id` pair against the
  actions table before writing; full Twilio signature validation on the
  websocket upgrade is out of scope.

## Effort + risk, honestly

Phases 0–4 ≈ a focused half-day, of which the relay (Phase 1) is most of it.
Real risks, in order: (1) Phase 0c account limitation would kill the
approach outright — probe it first; (2) track→speaker mapping subtleties;
(3) demo-day dependence on ngrok/laptop — mitigated by the fail-open
invariant meaning the worst case is exactly today's behavior. The UI already
being done (and the fallback being the current shipped behavior) is what
makes this worth attempting at all this late.
