# Your to-do list — fresh after merging `angie` into `ernqi`

Both `ernqi` (Workstream A — Supabase) and `angie` (Workstream C — frontend dashboard) are now merged together on the `ernqi` branch, conflicts resolved deliberately, fully type-checked and build-verified. Skim the bold lines if you're in a hurry.

---

## What this merge actually brought in, and what was done with it

**11 real conflicts, all resolved deliberately (not auto-merged blindly):**
- `app/page.tsx`, `app/globals.css` — took **angie's** versions wholesale. `ernqi`'s side was still the untouched `create-next-app` placeholder; angie has the real dashboard (patient header, pacing strip, attention card, confirmation trail) and the full design-token palette (calm/clinical teal + amber "protected" tint + purple "Juno" tint) from C1.
- `lib/types.ts`, `lib/mocks.ts`, `lib/supabase/admin.ts` — kept **ernqi's** versions. Angie's copies predate the `conversation_id` field on `Action` (needed for ElevenLabs transcript fetch) and predate the `typeof window` guard in `admin.ts` (angie's version used the `server-only` package, which throws outside Next's bundler and would've broken every one of B's Node test scripts).
- `lib/supabase/client.ts`, `next.config.ts`, `tsconfig.json`, `.gitignore` — trivial, kept ernqi's (functionally equivalent or a strict superset).
- `supabase/seed.sql` — kept **ernqi's** version. Angie's copy is pre-bugfix: it would have reintroduced the time-of-day missed-dose miscount (see below) and still has the unfilled `DEMO_RECEIVING_NUMBER` placeholder instead of the real number.
- `package.json` — hand-merged the union of both dependency sets: angie's `framer-motion`/`lucide-react` (UI) alongside ernqi's `@anthropic-ai/sdk`/`ai`/`zod`/`pg`/`dotenv`/`tsx`/`babel-plugin-react-compiler` (engine + backend tooling), plus both `lint` and `reseed` scripts.
- `package-lock.json` — regenerated for real via `npm install`, never hand-merged.

**One post-merge fix needed** (found via full regression, not guessed):
- `lib/mockApi.ts` (new file from angie) constructed two `Action` objects missing the `conversation_id` field required by ernqi's `types.ts` — added `conversation_id: null` to both.

**Full regression after all fixes — everything passes:** `tsc --noEmit` clean, `next build` succeeds (dashboard page + all 3 of B's API routes compile and render).

**Also fixed while in here — real schema drift, not just a merge artifact:** the live `actions` table has had a `conversation_id text` column since before this merge (added via a raw `ALTER TABLE` at some point), but it was never in any migration file. Added `supabase/migrations/0003_add_conversation_id.sql` (idempotent, `add column if not exists`) so a fresh `db push` from scratch now produces the same schema as what's actually live. Applied it and repaired the CLI's migration-history table — `supabase migration list` now shows `0001`/`0002`/`0003` all in sync between local and remote.

---

## 1. Wire the real dashboard up to live Supabase data (C7)
The merged `app/page.tsx` currently renders against `lib/mocks.ts` / `lib/mockApi.ts`, not the real database — that's expected, it's exactly the "build against mocks, swap later" sequencing the plan calls for. The swap itself (server components for initial load, Realtime subscription for live updates, per `tasks-frontend-ux.md` C7) hasn't happened yet. Real data is fully ready on the backend side (RLS-gated reads work, Realtime is live and tested, the `notice-scan` cron is actually creating real `proposed` action rows) — nothing is blocking this except someone doing the swap.

## 2. Real-call blocker — still open, unchanged from before
Twilio places the call cleanly, ElevenLabs never joins it. Test the browser widget directly, or upgrade Twilio out of trial. Still blocks a full live end-to-end demo run and any full rehearsal.

## 3. Deploy to Vercel (A8 / C7, needs the team)
Nothing's deployed yet — no Vercel project exists. Needed for: the live agent's `check_pacing_window` tool call (schema already confirmed correct, just needs a real URL), the post-call webhook actually receiving deliveries, and A8 (push all `.env.local` vars — including `DATABASE_URL` — into Vercel's project settings once this exists).

## 4. Register the post-call webhook + find the real signing secret
Once deployed: point ElevenLabs' webhook config at `https://<your-url>/api/elevenlabs/webhook`, get the real signing secret, set `ELEVENLABS_WEBHOOK_SECRET`. The signature-verification code is explicitly flagged in the route as unverified against ElevenLabs' actual scheme — confirm it once real docs/dashboard access is available.

---

## Not blocking you — for awareness only
- `DEMO_RECEIVING_NUMBER` is set to a real personal number — confirm before demo day it's the number you actually want ringing.
- Voice Design for the Kuno voice — not confirmed either way.
- The two providers in the seed (Riverside GP Practice, City Cardiology Clinic) both point at the same demo number — fine for now, just don't be surprised both "practices" ring the same phone.
- `ayo` branch (the earlier merge of `ernqi` into a teammate's branch, now folded into `main`) and this `angie` merge together mean `ernqi` now has everyone's work in one place — worth confirming with the team whether `ernqi` or `main` is the branch everyone should keep building on from here, so work doesn't fork again.
