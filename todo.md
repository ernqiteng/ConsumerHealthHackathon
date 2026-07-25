# Kuno — what's left

Updated after completing `docs/mvp.md` Phases 1–5 on `ayo`. Every phase below was verified against the live system (real browser click-throughs, real outbound calls, real Supabase rows) before being marked done — see `docs/mvp.md` for what each checkpoint required and `docs/ai.md` for every bug found along the way.

---

## Done — the product now works end to end, for real

- **Phase 1 — Confirmation Trail shows the real call result.** Trail entries carry the genuine transcript + Haiku summary from Supabase, verified word-for-word against the DB after real calls. Two real race conditions found and fixed (concurrent confirmAction overwrites; overlapping polls).
- **Phase 2 — Pacing Strip on real data.** New `/api/pacing-week` route; strip renders the real seeded schedule (26th + 28th protected, correct reasons), synthesizes missing dates as open.
- **Phase 3 — Check-in chat is a real streamed Claude conversation.** `useChat` against `/api/checkin`; quick replies and free text all go through real Sonnet; tool results drive the UI (access → call offer, handoff → step-back). Real prompt bug found and fixed: the model was handing off based on the *logged history* instead of what the patient expressed — all 5 red-team cases still pass after the boundary fix.
- **Phase 4 — Real initial load + Supabase Realtime.** Dashboard loads real patient/pacing/actions data and live-updates via a Realtime subscription — verified with a two-tab browser test (insert + status flip appeared in both tabs, zero refreshes). `lib/mockApi.ts` and `lib/mocks.ts` are deleted; nothing is mocked anymore.
- **Phase 5 — Full live run, twice, back to back.** Fresh reseed between runs, zero code changes: notice → real check-in → real call (receptionist answered and improvised) → confirmed outcome → real transcript in the trail, live. Major gap found and fixed during run 1: the ElevenLabs agent was never consuming the drafted brief (dynamic variables weren't referenced in its prompt; `first_message` was hardcoded) — Kuno now opens with its drafted mission and drives the call. Also fixed: drafted openings introduced the caller as "Juno" instead of Kuno.

Also done earlier: Vercel deploy (`https://kuno-two.vercel.app`), post-call webhook registered + linked + signature scheme confirmed, branch topology settled (`main` is trunk).

---

## What's actually left

### 1. Merge `ayo` into `main` and redeploy
All of Phases 1–5 live only on `ayo`. The deployed Vercel app still runs the old code — which matters for two concrete reasons: (a) the registered post-call webhook points at the deployment, and its old `confirmAction` lacks the race guard, so it can overwrite call summaries with different wording; (b) judges/teammates hitting the URL see the mock dashboard, not the real product. Merge `ayo` → `main` (when the team's ready), trigger the deploy hook, and add `ELEVENLABS_WEBHOOK_SECRET` to Vercel's env vars if not already done.

### 2. Attach the `check_pacing_window` tool to the live agent
Still unattached (`tool_ids: []`). The deployed `/api/pacing-window` route works and the tool schema was already probe-verified — it just needs creating + attaching now that a real public URL exists, then one test call asking "could we do it Thursday instead?" to confirm the agent uses live pacing data.

### 3. Rehearsals (Phase 6 / ai.md Step 18)
Everything technical is in place — the two Phase 5 runs were effectively improvised rehearsals already. Left: run the rehearsal deliberately, record the cleanest run (screen + audio) as the backup clip, and confirm the browser test widget still works as Fallback 2.

### 4. Demo-day housekeeping (nothing blocks on these)
- Reseed before the demo so the trail is clean (`npm run reseed`) — the cron will re-fire the notice within a minute.
- Both seeded providers still point at the same demo number — fine, just expected.
- Decide whether the ElevenLabs voice itself needs changing (Voice Design) — not confirmed either way.
