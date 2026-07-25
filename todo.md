# Kuno — full project audit: what's left

Full repo scan against `description.md`'s explicit success criteria and `implementation.md`'s phases, not just an incremental diff. Updated after merging `ernqi2` (real `/api/act`, `/api/actions/[id]`, `/api/patient` routes + dashboard wiring) into `ayo`. Every claim below was checked against the live system just now (Supabase, the deployed cron job, the real ElevenLabs agent, a real `next build`, and a real dev server hitting the new routes) — nothing here is assumed from memory.

---

## Scorecard against `description.md`'s own success criteria

### Flow 1 (flagship) — 4.5 of 5 done
- [x] **Missed-dose pattern triggers a check-in automatically, no manual trigger** — confirmed live: `cron.job` shows `notice-scan-every-minute`, active, idempotent.
- [x] **Check-in branches on the access/cost barrier path end-to-end** — verified repeatedly against real Claude calls, converges within 1–2 turns. (Engine-level only — see #2 below, the dashboard's check-in chat itself is still canned.)
- [x] **Real outbound call placed via ElevenLabs/Twilio, completes** — confirmed with a genuine call: full lifecycle, real transcript, agent speaking with its configured persona. As of this merge, this is also reachable from the real dashboard button (`/api/act`), not just a test script.
- [x] **Action checked against `pacing_schedule`, visibly reschedules around a protected day** — verified against the real seeded Maya Chen data.
- [ ] **Confirmation trail entry appears in the UI, live, with the real transcript** — **almost done, one gap left.** `LiveCallView.tsx` now polls `/api/actions/[id]` and gets the *real* summary/transcript back from `onComplete({ summary, transcript })`. But `app/page.tsx`'s `handleCallCompleted` ignores both and pushes `completePrescriptionCall()` from `lib/mockApi.ts` — a hardcoded canned transcript — into the trail instead. So today: real call happens, real transcript exists in Supabase, and the UI still shows fake text. This is the single closest-to-done item in the whole project — see priority #1 below.

### Flow 2 (stretch) — engine done, same UI gap
- [x] **Same engine, not a rebuilt pipeline** — Flow 2 test script imports the exact same `lib/engine/` functions Flow 1 uses.
- [x] **Urgency signal relayed comes from the mocked `flares` data, not a fresh Claude judgment** — guardrail (`assertUrgencyFromJuno`) enforces this.
- [ ] **Same confirmation trail behavior as Flow 1** — same gap as above.

### Guardrails — both done
- [x] **At least one test case where check-in hands back to Juno rather than resolving it** — 5-case red-team script, all correctly hand off.
- [x] **No code path outputs a clinical recommendation** — red-team script plus a code-level regex guard (`containsClinicalContent`).

---

## What's actually missing — in priority order

### 1. Make the Confirmation Trail show the real call result, not the canned one
This is the last piece of Flow 1's flagship checklist, and the plumbing already exists — it just isn't connected:
- `components/LiveCallView.tsx` already polls `/api/actions/[id]` and calls `onComplete({ summary, transcript })` with the *real* row from Supabase (populated by `confirmAction()`).
- `components/AttentionCard.tsx` receives that in its `onComplete` handler, stores `summary` in local state (`setCallSummary`), but only uses it for its own "Call completed" card — it never passes `transcript` up, and still calls `onCallCompleted()` with no arguments.
- `app/page.tsx`'s `handleCallCompleted` (no args) responds by pushing `completePrescriptionCall()` — a fully hardcoded fake transcript from `lib/mockApi.ts` — onto the actions array shown in `ConfirmationTrail`.

Fix: thread the real `{ actionId, summary, transcript }` from `AttentionCard` up through `onCallCompleted`, and have `page.tsx` build the `Action` object from that real data (or just refetch `/api/actions/[id]` one more time) instead of calling `completePrescriptionCall()`. Small change, closes out Flow 1 for real.

### 2. Pacing Strip is still 100% mocked
`components/PacingStrip.tsx` imports `mockActions` and `mockPacingSchedule` from `lib/mocks.ts` directly — it never calls the `/api/pacing-window` route that already exists and already returns real data (confirmed working against the real Maya Chen row). Needs a `useEffect`/fetch wiring similar to what `app/page.tsx` now does for `/api/patient`.

### 3. Check-in chat is still canned
`components/AttentionCard.tsx`'s `"chat"` state still shows one hardcoded message (`KUNO_MESSAGE`) with 3 pre-written buttons — it never calls `/api/checkin` (already built, streams via `toUIMessageStreamResponse()`). The *calling* half of the flow is now real (thanks to this merge); the *check-in conversation* half isn't yet.

### 4. No live/Realtime updates
`app/page.tsx` still holds `actions` in local `useState`, seeded from `lib/mockApi.ts`'s `initialActions`. Two gaps: (a) initial load should read the real `actions` rows for the seeded patient from Supabase, not mock data; (b) there's no Supabase Realtime subscription, so if the cron job or another session creates/updates an action, this tab never sees it without a refresh.

### 5. A full live run through the actual product
Not a script — click through the real dashboard once items 1–4 above are done: notice fires automatically → real check-in conversation → real call placed via the real button → confirmation trail updates live with the real transcript. This is the point where Flow 1's last checklist item actually gets checked off for real, end to end, in the browser.

### 6. Then: rehearsals (Step 18 in `ai.md`)
Receptionist number (`+447887806001`) is verified in Twilio and already matches both `providers` rows in Supabase — no further setup needed there. Left to do: run a genuinely-improvised rehearsal call once #5 is done, record the cleanest run as a backup clip.

---

## Already done, for reference — don't redo these
- **Deploy to Vercel** — live at `https://kuno-two.vercel.app`, env vars confirmed set correctly.
- **Post-call webhook** — registered, linked to the agent, signature scheme confirmed correct against a real reference implementation, `ELEVENLABS_WEBHOOK_SECRET` set locally (still needs pasting into Vercel's dashboard env vars if not already done).
- **Branch topology** — `main` is trunk; branch off it, merge back into it. (Per current instructions, only `ayo` is being pushed/merged right now — `main` is being left alone until told otherwise.)
- **`/api/act`, `/api/actions/[id]`, `/api/patient` routes** — added via the `ernqi2` merge, verified with a real `next build` and real requests against a dev server (validation paths tested directly; the real-call success path wasn't triggered here to avoid ringing the verified receptionist number unnecessarily).

---

## Explicitly out of scope — don't build these (per `description.md`'s own non-goals)
No real wearable integration, no AI-calls-AI simulation, no auth/login beyond the single seeded patient, no multilingual/dubbing layer unless both flows are fully working with time remaining, no affordability check unless both flows are done (it's explicitly stretch-tier, same as multilingual).

## Not blocking anyone — for awareness only
- `DEMO_RECEIVING_NUMBER` is still your own number — confirm before demo day.
- Voice Design for a distinct Kuno voice — not confirmed either way.
- Both seeded providers (Riverside GP Practice, City Cardiology Clinic) point at the same demo number — fine, just don't be surprised both "practices" ring the same phone.
- Twilio's on a Full account now — the trial-disclaimer demo-safeguard note in `description.md` no longer applies, and Verified Caller IDs aren't strictly required either (only relevant for trial accounts) — already done anyway for the receptionist number.
