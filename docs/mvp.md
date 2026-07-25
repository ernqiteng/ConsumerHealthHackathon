# Kuno — MVP completion plan

Step-by-step implementation plan to close out everything left in `todo.md`, in the same priority order. Each phase has a concrete checkpoint — verify it for real (typecheck, build, and an actual dev-server request/click-through) before starting the next phase. Don't skip ahead if a checkpoint fails.

**Ground rules for this plan:**
- All work happens on `ayo`. Don't merge into or push `main` — that's being handled separately right now.
- Commit at the end of each phase that passes its checkpoint, not before.
- Phases 1 and 5 place a **real** outbound call to the verified receptionist number (`+447887806001`). Don't run those checkpoints back-to-back repeatedly — once per phase is enough to prove it works.
- Every phase below was scoped against the actual current code (not assumed) — file names, prop shapes, and route signatures are what's really in the repo as of the `ernqi2` merge.

---

## Phase 1 — Confirmation Trail shows the real call result

**Closes:** todo.md #1. This is the last unchecked box in Flow 1's flagship checklist, and the plumbing already exists — it's just not connected.

**What's true right now:** `components/LiveCallView.tsx` already polls `/api/actions/[id]` and calls `onComplete({ summary, transcript })` with the real Supabase row. `components/AttentionCard.tsx` receives that, but only keeps `summary` for its own local "Call completed" card (`callSummary` state) and calls `onCallCompleted()` with **no arguments**. `app/page.tsx`'s `handleCallCompleted` responds by pushing `completePrescriptionCall()` — a hardcoded fake transcript from `lib/mockApi.ts` — onto the `actions` array that `ConfirmationTrail` renders.

**Steps:**
1. In `components/AttentionCard.tsx`, change the `AttentionCardProps` type: `onCallCompleted: (result: { actionId: string; summary: string | null; transcript: string | null }) => void`.
2. In the `state === "calling"` block, change `onComplete={({ summary }) => { ... onCallCompleted(); ... }}` to pass the full result through: `onComplete={(result) => { setCallSummary(result.summary); onCallCompleted({ actionId, ...result }); setState("completed"); }}`.
3. In `app/page.tsx`, rewrite `handleCallCompleted` to accept that argument and build a real `Action` object from it (matching the `Action` type in `lib/types.ts`) instead of calling `completePrescriptionCall()`. Simplest correct approach: construct the object directly from the passed fields (`id: actionId, status: "completed", confirmation_transcript: transcript, summary, ...`) rather than an extra refetch — the data's already there.
4. Drop the now-unused `completePrescriptionCall` import in `page.tsx`. Leave `schedulePrescriptionCall`/`initialActions` alone for now — `schedulePrescriptionCall()` is only used for the transient "calling" placeholder row (`handleCallScheduled`), which is a separate, lower-priority polish item, not part of this phase's scope.

**Checkpoint:**
- `npx tsc --noEmit` and `npx next build` both clean.
- Run a real dev server, use the real dashboard button to place one real call (`patientId`/`providerId` from `/api/patient`), let it complete, and confirm the Confirmation Trail entry shows the **actual** transcript/summary from Supabase — cross-check by querying the `actions` row directly (`select confirmation_transcript, summary from actions where id = '<actionId>'`) and confirming it matches what's on screen, word for word, not the old canned "Kuno: Hello, I'm Kuno, calling on Maya Chen's behalf..." text.
- Commit only after that visual + DB cross-check passes.

---

## Phase 2 — Pacing Strip on real data

**Closes:** todo.md #2. `components/PacingStrip.tsx` currently imports `mockActions` and `mockPacingSchedule` from `lib/mocks.ts` directly — it never touches Supabase.

**Design decision:** the existing `/api/pacing-window` route only answers for a single date (built for the ElevenLabs mid-call tool, not the dashboard). Rather than firing 7 sequential requests at it, add one new route that returns a full week in one call, matching the shape `PacingStrip` already expects.

**Steps:**
1. New file `app/api/pacing-week/route.ts`: `GET` with `patientId` and optional `start` (default: today, `YYYY-MM-DD`). Query `pacing_schedule` for that `patientId` where `date` falls in `[start, start+6days]`, and `actions` for that `patientId` (table's small — no need to filter further). Return `{ days: PacingDay[], actions: Action[] }`.
2. Update `PacingStrip.tsx` to accept a `patientId: string | null` prop, `useEffect`-fetch `/api/pacing-week?patientId=...` (same pattern as `/api/patient` in `page.tsx`), and replace `mockPacingSchedule`/`mockActions` with the fetched `days`/`actions`. The existing render logic (badge placement, "moved from" detection) is already generic over the `PacingDay`/`Action` shapes — it shouldn't need to change.
3. In `app/page.tsx`, pass `patientId={patientContext?.patientId ?? null}` down to `<PacingStrip />`. Handle the `null` case the same way `AttentionCard` already does (don't render the real grid until an ID is available — a brief loading state is fine).

**Checkpoint:**
- `npx tsc --noEmit` and `npx next build` clean.
- Real dev server: load the dashboard, confirm the pacing grid shows the actual dates and actual protected days from Supabase for the seeded Maya Chen row (cross-check with a direct `select * from pacing_schedule where patient_id = '...'`).
- Commit.

---

## Phase 3 — Check-in chat wired to `/api/checkin`

**Closes:** todo.md #3. `AttentionCard.tsx`'s `"chat"` state is still one hardcoded message (`KUNO_MESSAGE`) with 3 pre-written buttons — it never calls the real, already-working `/api/checkin` route.

**Dependency check done:** `/api/checkin` streams via `toUIMessageStreamResponse()`, which pairs with the `useChat` hook — but **`@ai-sdk/react` is not currently installed** (checked `node_modules/@ai-sdk/` — only `anthropic`, `gateway`, `provider`, `provider-utils` are there). This phase starts with `npm install @ai-sdk/react`.

**Steps:**
1. `npm install @ai-sdk/react` (matching the installed `ai@^7.0.37` major version).
2. Replace the hardcoded `"chat"` block in `AttentionCard.tsx` with a real `useChat({ api: "/api/checkin", body: { patientId } })`-driven UI: render the streamed `messages`, keep the free-text input wired to `sendMessage`.
3. React to the two tools the backend can call mid-stream: watch the message parts for a `classify_barrier` tool result → transition to `state === "access"`; a `handoff_to_juno` tool result → transition to `state === "handoff"`. (Inspect the actual `UIMessage` part shape from the installed `ai` version before wiring this — don't assume a shape from memory.)
4. Keep the 3 quick-reply buttons, but have them send their canned phrase through the same real `sendMessage` call instead of locally jumping state — so even the "quick reply" shortcut exercises the real Claude call end to end.

**Checkpoint:**
- `npx tsc --noEmit` and `npx next build` clean.
- Real dev server, manually exercise all 3 conversation paths: (a) an access-barrier phrasing → real Claude call → `classify_barrier` fires → lands on `"access"`; (b) an emotionally-loaded message (reuse phrasing from the existing red-team script) → `handoff_to_juno` fires → lands on `"handoff"`, no attempt to resolve it; (c) confirm no clinical content appears in any response.
- Commit.

---

## Phase 4 — Real initial load + Supabase Realtime

**Closes:** todo.md #4. `app/page.tsx` still seeds `actions` from `lib/mockApi.ts`'s `initialActions`, and there's no live subscription — another tab or the cron job updating the DB never reflects here without a manual refresh.

**Steps:**
1. Add a way to fetch the real initial `actions` list for the patient — either a small new `GET /api/actions?patientId=...` route, or extend Phase 2's `/api/pacing-week` response (it already returns `actions`) and reuse that for the initial trail state too, to avoid a second redundant fetch.
2. Replace `initialActions` in `page.tsx` with that real fetch result once `patientContext` resolves.
3. Add a Supabase Realtime subscription (client-side, **anon key only** — never the service-role key in browser code) on `actions`, filtered `patient_id=eq.<id>`, so `INSERT`/`UPDATE` events push into local state directly.
4. Once nothing imports `lib/mockApi.ts` anymore (check `schedulePrescriptionCall` usage from Phase 1's note — either fold that placeholder logic inline into `page.tsx` or leave `mockApi.ts` as a deliberately-kept dev fallback), decide whether to delete the file. Don't delete it while anything still depends on it.

**Checkpoint:**
- `npx tsc --noEmit` and `npx next build` clean.
- Open two browser tabs on the dashboard. Place a real call in one tab; confirm the Confirmation Trail in the **other** tab updates live, with no refresh. This is the actual proof Realtime is wired — polling alone wouldn't show this without navigating.
- Commit.

---

## Phase 5 — A full live run through the actual product

**Closes:** todo.md #5. Not code — a manual, nothing-mocked walkthrough, matching `docs/ai.md`'s own CHECKPOINT 18 gate.

**Steps:**
1. Reseed or wait for the cron job (`notice-scan-every-minute`) to naturally fire a fresh notice.
2. Click through for real, start to finish: notice appears → real check-in conversation (Phase 3) → access barrier identified → "Yes, make the call" → real ElevenLabs/Twilio call → Confirmation Trail updates with the real transcript (Phase 1) → Pacing Strip reflects the real schedule (Phase 2) → all of it live without a page refresh (Phase 4).
3. Run the whole thing **twice back to back**, reseeding between runs, with zero code changes and zero manual DB edits in between.

**Checkpoint:** both runs clean, end to end, no manual intervention. If either run needs a manual fix, that's a bug in one of Phases 1–4 — go back and fix it there, don't patch around it here.

---

## Phase 6 — Rehearsals

**Closes:** todo.md #6. Already unblocked — the receptionist number (`+447887806001`) is verified in Twilio and matches both `providers` rows in Supabase.

**Steps:** once Phase 5 passes, run a genuinely-improvised rehearsal call (the receptionist asks Kuno to repeat something, is slow finding a slot, asks an off-script question) and record the cleanest run as a backup clip, per `docs/ai.md` Step 18.

**Checkpoint:** a clean recorded rehearsal exists as a fallback asset. This is the final gate — once it's done, the workstream is demo-ready.
