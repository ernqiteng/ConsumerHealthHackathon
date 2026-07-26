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

**Status: done, verified with a real call, working end-to-end.** Relay
(`npm start` in `relay/`) + a free `cloudflared` tunnel (`cloudflared tunnel
--url http://localhost:8788`) + `LIVE_TRANSCRIPT_WSS_URL=wss://<tunnel-id>
.trycloudflare.com` in `.env.local`, then one real receptionist call from the
UI. Confirmed via Playwright watching `/call/[actionId]` live: bubbles
started appearing at t=12s into the call and grew continuously (Kuno and
Receptionist both, correctly attributed and ordered) through t=64s, then at
completion the view correctly switched to ElevenLabs' own authoritative
transcript (fewer, more consolidated lines than Deepgram's — expected, since
Deepgram segments by speech pause where ElevenLabs consolidates per
conversational turn). Zero UI code changed to make this work, as designed.
Relay logs confirmed the full chain: `callSid` present in ElevenLabs'
response (empirically confirmed against our own account, not just docs),
`after()` survived past the response, the answered-poll worked, stream
attach succeeded. The call itself completed completely normally throughout.

One real bug caught and fixed along the way: `startLiveTranscriptFork`'s
early returns (missing `wssUrl`/`callSid`) were originally silent — the
first real end-to-end attempt looked identical to a total failure with zero
diagnostic trace anywhere. Added explicit logging at every decision point
before re-testing; the second attempt is the one described above.

Not yet done, not yet needed: the failure-path re-verification (kill the
relay mid-call, confirm graceful degradation) — the fail-open code paths are
in place and reasoned through, but not separately exercised live.

## Phase 5 — Demo hardening + deploy story

- Deployed Vercel app + relay: the relay can't run on Vercel (no persistent
  websockets). Demo setup = relay + a fresh `cloudflared` tunnel on the demo
  laptop (already running things), `LIVE_TRANSCRIPT_WSS_URL` set in Vercel
  env to that session's tunnel URL — **the free tunnel URL changes every
  restart**, so this has to be re-set right before the demo, not once in
  advance. A free Railway/Render service is the stretch alternative if a
  laptop-independent, stable-URL deploy is wanted.
- Pre-demo checklist addition: start relay + tunnel before the demo and set
  the fresh URL in Vercel, or consciously leave the env var unset/commented
  and fall back to reveal-at-end (already rehearsed, honest, zero setup).
- Security note (accepted hackathon shortcut, **not yet implemented**,
  flagging honestly rather than claiming otherwise): `relay/server.mjs`
  currently trusts whatever `action_id` arrives in the Twilio `start` event's
  customParameters without validating it against the actions table, and
  there's no Twilio signature validation on the websocket upgrade. Low real
  risk (the tunnel URL is an unguessable random subdomain, torn down after
  the demo), but worth a few lines if this ever runs somewhere less
  throwaway.

## Effort + risk, honestly

Phases 0–4 took a few focused hours, most of it the relay (Phase 1) and
diagnosing the silent-failure bug in Phase 4. Real risks, in order that they
actually bit: (1) the silent early-return in Phase 4 wasted one whole real
call before logging exposed it — always log every decision point in
fire-and-forget code, not just errors; (2) demo-day dependence on the
tunnel's session-specific URL — mitigated by the fail-open invariant meaning
the worst case, if the tunnel isn't set up in time, is exactly today's
reveal-at-completion behavior, not a broken demo. The UI needing zero
changes (and the fallback being the already-shipped behavior) is what made
this worth attempting at all this late, and why it worked.
