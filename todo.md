# Kuno — what's left

Written after finishing `p2&3.md` (screens 2 & 3 rebuild) on `ayo`, all 7 phases
done and committed. See `p2&3.md` for the full phase-by-phase record and
`docs/todo-2026-07-26.md` for the backend work (Phases 1–5 of `docs/mvp.md`)
that came before it.

---

## Done

- **Screens 2 & 3 are real, separate pages** — `/checkin` and
  `/call/[actionId]`, not cards embedded in the dashboard. Matches the UI
  brief's "edge-to-edge, you've left the dashboard" intent.
- **Screen 2** (check-in chat): side-by-side bubble mechanic, Kuno's mascot
  avatar, amber `kuno-accent`/`kuno-surface` palette, IBM Plex Mono reserved
  for call-log metadata. Runs purely in the patient's chosen language — no
  English caption shown alongside it (deliberate deviation from the original
  brief, by request). Default check-in language is Chinese, not Yoruba
  (Yoruba TTS isn't supported by any ElevenLabs voice model). Verified against
  both real Claude round-trips and a hand-written mock script matching
  `calls.md` exactly.
- **Screen 3** (call log): GP practice header, Live/Recording indicator, mono
  timer, full-width transcript that auto-scrolls to the latest turn (no more
  boxed-in scroll panel), Kuno vs. Receptionist bubbles, and an inline
  "📅 Checked against protected rest day" badge on the pacing-negotiation turn
  — detected via keyword match so it works on real (dynamic) transcripts, not
  just the mock script.
- **Completed calls now actually show the conversation.** Found a real gap:
  the completed-call page was discarding the transcript entirely, showing
  only a plain summary banner. Fixed — the full call now renders as bubbles
  under "The call, in full."
- **Mock harness** (`NEXT_PUBLIC_MOCK_SCREENS=1`, `lib/mock/*`) lets both
  screens be built and demoed without touching Claude/ElevenLabs/Supabase.
  Caught one real incident during this work: an early version placed a real
  outbound call during automated testing because `placeCall()` wasn't gated —
  fixed immediately, the stray call was hung up via the Twilio API.
- **Mobile QA**: zero horizontal overflow at 390×844 across all three pages
  and every state (checked via Playwright, not eyeballed), accessibility
  panel confirmed working on all three pages. Found and fixed one incidental
  overflow bug in `ConfirmationTrail.tsx` (screen 1) — a stray corrupted DB
  row's unbroken JSON text had nowhere to wrap; added `wrap-break-word` so
  this can't recur with any future long, space-less description.
- **Voice-mode input ("Talk with Kuno").** A second entry bar on the notice
  card alongside "Start check-in," routing to `/checkin?mode=voice`. New
  `lib/useVoiceInput.ts` wraps the Web Speech API's `SpeechRecognition` for
  speech-to-text, mic button shown above the existing typed input (which
  stays as a fallback, not replaced) — tap to speak, interim transcript shown
  live, final result goes through the same `sendMessage()` path as typed
  input either way. Caught and fixed one accessibility gap during testing
  (the mic button had no accessible name). **Not yet verified with a real
  microphone** — headless testing confirmed the UI/routing/fallback logic,
  but actual speech recognition needs a real browser + mic to try.
- **Screen 1 rebuilt** to match `docs/ui-brief-v2.md`'s Juno-style Home:
  `ForestIllustration`, `GamificationRow` (decorative — trophy/streak/tasks/
  gift/gear, none functional, matches the real Juno app), `KunoNoticeBar`
  (Kuno's amber entry point, reuses `/checkin` and the `kuno-accent` tokens),
  `TodaysPlanCard` (the pacing week folded inline, shows the protected rest
  day and — once Kuno books something — the new booking next to it, the
  demo's closing beat), `BottomNav` (5-tab illusion, only Home routes
  anywhere). Replaces `PatientHeader`/`PacingStrip`/`ConfirmationTrail`/the
  old `AttentionCard` notice-card. Reviewed for integration and found two
  real bugs, both fixed and verified against the live database: (1) the
  opening state was completely broken on a fresh reseed — a plain
  `actions.length > 0` check didn't distinguish Juno's raw "proposed" flag
  from Kuno having actually acted, so the notice bar never showed and the
  update badge showed immediately; (2) the "Booked by Kuno" pill in
  `TodaysPlanCard` excluded `status === "completed"`, so it vanished at the
  exact moment a real call finished instead of persisting as the payoff.

---

## What's actually left

### 1. Fix the ElevenLabs phone number, then do one real call
`ELEVENLABS_PHONE_NUMBER_ID` in `.env.local` no longer resolves — placing a
real call now fails with a 404 (`document_not_found`) before Twilio is ever
reached. Nothing rings, no charge, but it means **no real call can be placed
until this is fixed**. See `docs/elevenlabs.md` for the existing contingency
(registering a fresh number, or switching the whole account). Once fixed, do
one real receptionist call end-to-end to verify Phase 6's completed-
transcript view against genuine ElevenLabs data (only mock-verified so far).

### 2. Delete the mock path once #1 passes
`lib/mock/checkin-script.ts`, `lib/mock/call-script.ts`,
`NEXT_PUBLIC_MOCK_SCREENS`, and the `MOCK_MODE` branches in
`app/checkin/page.tsx` / `components/LiveCallView.tsx` /
`app/call/[actionId]/page.tsx` were deliberately kept in place *specifically*
because #1 was blocking real verification. Remove them once a real call
confirms the new design — don't ship demo day with a dead mock branch in
the code.

### 3. Merge `ayo` → `main` and redeploy
Still outstanding from before this UI work started, and now even more true —
`main` currently runs the pre-screens-2/3 (and pre-screen-1-rebuild) build.
`main` stays untouched until you say otherwise.

### 4. Screen 1 follow-ups
Mostly done now (see Done, above). Two things noticed, not addressed:
- **No language switcher.** The old `PatientHeader`'s dropdown (switch to
  English/Yoruba) has no replacement — `language` is hardcoded to `"zh"` with
  no setter used anywhere. Might be intentional for a fixed-language demo,
  but there's currently no UI way to test/demo other languages without
  editing the URL directly.
- **No persistent action history on the dashboard.** `ConfirmationTrail.tsx`
  (the old "every action is visible, reviewable, and confirmed" list) was
  deleted rather than restyled — reasonable, since it isn't part of
  `docs/ui-brief-v2.md`'s screen-1 spec, and the detailed "exactly what was
  said" review still exists on `/call/[actionId]` right after each call. But
  there's no way to re-open a *past* call's full transcript from the
  dashboard once you've navigated away from it.

### 5. Verify voice input with a real microphone
The UI, routing, and text-input fallback are all confirmed working; actual
speech recognition (does it correctly transcribe Chinese/English speech and
feed it into the chat) hasn't been tried against a real mic yet.

### 6. Accessibility floor — not fully audited
Confirmed the accessibility panel opens correctly on all three pages, but
haven't specifically checked: visible focus states on the new bubbles/
buttons, or contrast of `--kuno-accent` against `--kuno-surface` and white
(the brief calls both out explicitly).

### 7. Rehearsal recording
Once #1–#3 are done, do a deliberate, timed dry run of the full script (both
languages) and record the cleanest take as the demo backup clip, per
`docs/mvp.md` Phase 6 — still not done.

### 8. Two small backend anomalies noticed, not fixed (out of scope — receptionist-call logic)
- When `placeOutboundCall` throws (as it did during #1's failed attempt), the
  action row is left at `status: "calling"` with `conversation_id: null`
  instead of being marked `"failed"`.
- The same failed attempt's `call_brief` came back from Claude with garbled,
  XML-tag-like content in the `boundaries` field — possibly a one-off model
  glitch, but only ever observed this once, so it's worth a second look if it
  recurs rather than assumed-fixed.

### 9. Demo-day housekeeping (nothing blocks on these)
- Reseed before the demo (`npm run reseed`) so the trail is clean.
- Confirm which language to actually demo with — Chinese is the current
  default; Yoruba is still selectable but not TTS-supported.
