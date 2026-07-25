# Wire the dashboard to real data (todo.md item #2)

> Implementation plan for todo.md item #2, agreed 2026-07-25. Item #1 (`/api/act`) landed and was verified with a real outbound call earlier the same day.

## Context

The dashboard (`app/page.tsx` + components) is a polished but fully client-side simulation running on `lib/mocks.ts` / `lib/mockApi.ts`: the check-in "chat" is one hardcoded message with pre-scripted buttons, and initial data never touches Supabase. Item #1 (`/api/act` + real call placement + `LiveCallView` polling) is already done and verified with a real phone call. This task replaces the remaining mock layer with:
- real Supabase reads for initial load,
- a Supabase Realtime subscription on `actions`,
- a real streaming chat against the existing `/api/checkin` route,
- and (user-confirmed) resolution of the dangling `proposed` action row created by the notice-scan cron, so the trail never shows a stale duplicate.

## Key existing pieces to reuse (no rebuilding)

- `lib/supabase/client.ts` — anon browser client, already exists, made for exactly this.
- `lib/supabase/admin.ts` — service-role server client for the Server Component fetch.
- `app/api/checkin/route.ts` — already streams via `ai@7.0.37` `toUIMessageStreamResponse()`; expects `{ messages, patientId }`.
- `app/api/act/route.ts`, `app/api/actions/[id]/route.ts`, `components/LiveCallView.tsx` — item #1 work, working; only additive changes.
- `components/ConfirmationTrail.tsx` — already prop-driven, no changes.
- RLS (`0002_rls.sql`) already grants anon SELECT on all tables — Realtime events will pass RLS.

## New dependency

`npm install @ai-sdk/react@4.0.40` — verified: it pins `ai@7.0.37` exactly (matches installed) and peer-accepts `react@19.2.4`. Install early, then `tsc --noEmit`. Before writing the hook call, read `node_modules/@ai-sdk/react/dist/index.d.ts` to confirm the exact `useChat` initial-messages/transport option names (do not guess).

Tool-part shape (already confirmed against installed `ai` types): parts are `type: "tool-<toolName>"` with discriminated `state`; `output` exists when `state === "output-available"`.

## Resolving the proposed row — mechanism

`actions.status` has no "superseded" value, and reusing `completed` for a chat-only resolution would lie in the trail. So: **DELETE the proposed row** at resolution points, via one shared helper.

**New `lib/engine/resolveNotice.ts`:**
```
resolveProposedAction(proposedActionId?: string | null): Promise<void>
```
No-op if falsy; else `supabaseAdmin.from("actions").delete().eq("id", id).eq("status", "proposed")` (status guard prevents deleting a row that moved on). Log-don't-throw — cleanup must never break the primary flow.

Call sites:
1. `lib/engine/act.ts` — `runAction` gains optional `proposedActionId?: string`; call helper right after the new action row inserts successfully (don't gate cleanup on the outbound call succeeding).
2. `app/api/act/route.ts` — accept `proposedActionId` in body, pass through.
3. `app/api/checkin/route.ts` — accept `proposedActionId` in body (route-level const, readable by both tool closures):
   - `classify_barrier.execute`: if `barrier !== "access"` → resolve (terminal, no call coming). Return `{ recorded, barrier, evidence, resolved: barrier !== "access" }`.
   - `handoff_to_juno.execute`: after existing insert → resolve.
   - `barrier === "access"` deliberately does NOT resolve — resolution happens when the user actually clicks "Yes, make the call". If they never click, the proposed row correctly remains.

## File-by-file

1. **`lib/engine/resolveNotice.ts` (new)** — helper above.
2. **`lib/engine/act.ts`** — optional param + one call.
3. **`app/api/act/route.ts`** — pass-through.
4. **`app/api/checkin/route.ts`** — wire `proposedActionId` into both tools as above.
5. **`supabase/migrations/0004_realtime.sql` (new)** — `alter publication supabase_realtime add table actions;`. May be a no-op if the team already toggled it in the dashboard (docs/todo2.md hints Realtime was tested) — verify empirically first (see Verification); flag to user that this must be run against the live project (I don't run SQL against their live DB unprompted).
6. **`app/page.tsx`** — becomes an **async Server Component**: `Promise.all` via `supabaseAdmin` for patient (single), gp_practice provider, 7-day pacing window from today, all actions newest-first. Renders `<Dashboard patient provider pacing initialActions />`. Deletes the `useState(initialActions)` + `/api/patient` client fetch (superseded; no waterfall, no empty-state flash).
7. **`components/Dashboard.tsx` (new, "use client")** — owns:
   - `actions` state seeded from props; ONE Realtime channel: `postgres_changes` on `actions` filtered `patient_id=eq.<id>`; INSERT→prepend, UPDATE→replace-by-id, DELETE→remove-by-id; `supabase.removeChannel` on unmount.
   - **Sticky `noticeActionId`** — set once when a `proposed` row first appears, cleared ONLY by `onResolved()` from AttentionCard. Critical: do NOT reactively gate AttentionCard on "a proposed row exists in state" — the resolution DELETE event would unmount it mid-call. This is the highest-risk logic bug in the feature; implement the sticky pattern deliberately.
   - Renders PatientHeader/PacingStrip/AttentionCard-or-quiet-empty-state/ConfirmationTrail via props (flat tree — prop drilling, no Context).
8. **`components/PatientHeader.tsx`** — take `patient: Patient`, render name + map conditions to chips. "Last sync: just now" stays static (no data source; known minor gap).
9. **`components/PacingStrip.tsx`** — take `{ pacing: PacingDay[]; actions: Action[] }`, drop mock imports; "Moved off a protected rest day." caption becomes conditional on `actions.some(a => a.rescheduled_from)`.
10. **`components/AttentionCard.tsx`** — the big rewrite:
    - Props: `{ noticeActionId: string; patientId: string; providerId: string; providerName: string; onResolved: () => void }` (drop `onCallScheduled`/`onCallCompleted` — Realtime feeds the trail now).
    - Keep typing-dots/word-reveal animation purely as polish on ONE static seeded assistant opener message (`KUNO_MESSAGE`) — no model call for the opener.
    - `useChat` with `DefaultChatTransport({ api: "/api/checkin", body: { patientId, proposedActionId: noticeActionId } })`.
    - Quick-reply buttons become real `sendMessage({ text: ... })` turns — including "I'm feeling overwhelmed", which now genuinely depends on the model calling `handoff_to_juno` (re-test explicitly).
    - Effect scans messages for `tool-classify_barrier` / `tool-handoff_to_juno` parts with `state === "output-available"`: access → existing "access" state (call CTA); other barriers → new small neutral "ack" state; handoff → existing "handoff" state. Define output types locally — NEVER import from the route file (would pull `supabaseAdmin` client-side and throw).
    - `onResolved()` fires on entry to terminal display states only: `completed`, `handoff`, `ack`. NOT on `calling`.
    - `placeCall()` adds `proposedActionId: noticeActionId` to the `/api/act` body.
11. **`components/LiveCallView.tsx`** — no changes.
12. **`components/ConfirmationTrail.tsx`** — no changes.
13. **Delete `lib/mocks.ts` + `lib/mockApi.ts`** — last step; grep first to confirm zero remaining imports (currently only `app/page.tsx` + `PacingStrip.tsx`).

## Sequencing

1. Backend: `resolveNotice.ts` + `act.ts` + `/api/act` + `/api/checkin` changes — independently curl/script-testable.
2. Realtime: verify live status empirically first, then write/run `0004_realtime.sql` if needed.
3. `npm install @ai-sdk/react@4.0.40` + `tsc --noEmit` immediately.
4. `app/page.tsx` + `Dashboard.tsx` — validate Realtime rendering before touching chat.
5. `PatientHeader` + `PacingStrip` (mechanical).
6. `AttentionCard` rewrite (riskiest, last — depends on stable Dashboard contract).
7. Delete mocks; full verification.

## Verification (no new phone call required except optionally one)

1. **Realtime probe first**: dashboard (or a bare test page) open + SQL-editor `UPDATE` on the existing completed action row from the earlier real-call test → confirm the event arrives. Silent-failure mode is: socket connects, no events → publication not enabled → run migration 0004.
2. Notice surfacing: with a `proposed` row present (cron-created, or force one via a missed-dose tweak), load dashboard → AttentionCard appears with no manual trigger (description.md success criterion).
3. Benign barrier path ("I just forgot…") → `ack` state, proposed row deleted (verify via SQL), dashboard returns to quiet state.
4. Handoff path (red-team style input) → `handed_back` row appears live in trail, proposed row gone.
5. Access path → "Yes, make the call" → real `/api/act`. Optionally let it ring once to prove the full loop (infra already proven), or hang up and confirm the failed state renders.
6. `tsc --noEmit` + `npm run build` clean.
7. Copy this plan to `docs/plan-dashboard-live-wiring.md` (user request).

## Known gaps / flags for the user

- Migration 0004 must be run against the live Supabase project by someone with credentials (SQL editor or `supabase db push`) — may be a no-op if Realtime was already dashboard-toggled.
- "Last sync: just now" remains static (no data source in schema).
- The ElevenLabs post-call webhook (todo #4) remains unregistered; the polling fallback in `/api/actions/[id]` covers completion detection.
