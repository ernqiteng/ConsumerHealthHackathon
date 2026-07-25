# Your to-do list — fresh after merging `ernqi` (now including `angie`) into `ayo`

Everyone's work is now in one place on `ayo`: Workstream A (Supabase — schema, RLS, seed, cron), Workstream B (this branch — the full engine + API routes), and Workstream C (dashboard UI, just merged in via `ernqi`). Fully regression-tested after merging — see the commit log for exact details. Skim the bold lines if you're in a hurry.

---

## What this merge actually brought in

`ernqi` had already merged `angie`'s dashboard work into their own branch (documented in their `todo2.md`) before I merged `ernqi` into `ayo` — so this merge inherited all of their conflict resolutions automatically and needed only a few of its own:

- **`ai.md`** — kept mine (theirs was an older copy predating the Step 11 real-call fix documentation).
- **`package.json`** — merged the union (angie's `framer-motion`/`lucide-react` for the UI, alongside the engine/backend deps). Dropped `server-only` — confirmed unused (angie's original `admin.ts` used it, but ernqi already replaced that with the `typeof window` guard before this merge, so the dependency was dead weight).
- **`supabase/migrations/0001_schema.sql`** — reverted my earlier direct edit (I'd added `conversation_id` inline). ernqi's branch has the correct fix as a separate `0003_add_conversation_id.sql` migration instead — the right pattern for a column added to an already-applied migration, and having both was redundant.
- Everything else merged cleanly with no conflicts — a real sign the team's file boundaries have stayed clean (I own `lib/engine/`, `app/api/`; A owns `supabase/`; C owns `components/`, `app/page.tsx`).

**Full regression after the merge + cleanup, all green:** `tsc --noEmit`, `next build` (dashboard page + all 3 API routes), and all 8 engine test scripts. Also loaded the actual dashboard page in a real request — HTTP 200, genuinely renders "Maya Chen" and "Kuno" content.

---

## What's actually left

### 1. Wire the dashboard to real data (the big one)
Checked directly: `app/page.tsx` imports everything from `lib/mockApi.ts` — **not** live Supabase, and **not** my real `/api/checkin` route. This is expected sequencing (mocks first, per the plan), not a bug, but it's the main remaining gap between "looks like a demo" and "is the demo": server components / Realtime subscription for the dashboard data (`tasks-frontend-ux.md` C7), and pointing the check-in UI at `/api/checkin` (streaming via `useChat`, which the route already supports) instead of `lib/mockApi.ts`'s canned responses.

### 2. Deploy to Vercel
Still nothing deployed. Needed for: attaching the `check_pacing_window` tool to the live agent (schema already confirmed correct), and the post-call webhook actually receiving deliveries. Push every `.env.local` var into Vercel's project settings, including `DATABASE_URL`.

### 3. Register the post-call webhook + find the real signing secret
Once deployed: point ElevenLabs' webhook config at `https://<your-url>/api/elevenlabs/webhook`, get the real signing secret, set `ELEVENLABS_WEBHOOK_SECRET`. The signature-verification code is explicitly flagged as unverified against ElevenLabs' actual scheme.

### 4. Settle which branch is the real one going forward
ernqi flagged this themselves in `todo2.md` and it's still unresolved: with `ayo`, `ernqi`, and `main` all having diverged and been merged into each other in different combinations, the team should explicitly agree on one branch everyone pushes to from here (`main`, most likely, now that everything's converged) — otherwise this exact merge dance repeats itself again.

### 5. A full live run through the actual product, not scripts
Now that real calling works (confirmed last session — full call lifecycle, real transcript, real confirm write-back) **and** the dashboard exists **and** real seed data exists, the next meaningful milestone is clicking through the real UI end-to-end: notice fires automatically → check-in conversation → real call placed → confirmation trail updates live. Nothing's technically blocking this except items 1 above (dashboard still on mocks).

### 6. Once the dashboard is wired and a full run works: rehearsals (Step 18)
Decide who plays the receptionist, verify their number in Twilio, do a genuinely-improvised rehearsal call, record the cleanest run as the backup clip.

---

## Not blocking you — for awareness only
- `DEMO_RECEIVING_NUMBER` still your own number, confirm before demo day.
- Voice Design for the Kuno voice — not confirmed either way.
- Both seeded providers (Riverside GP Practice, City Cardiology Clinic) point at the same demo number — fine, just don't be surprised both "practices" ring the same phone.
- There's a stray empty `a.py` in the repo root from somewhere — harmless, but worth a `git rm` next time someone's doing housekeeping.
- Twilio's on a Full account now — the trial-disclaimer demo-safeguard note no longer applies.
