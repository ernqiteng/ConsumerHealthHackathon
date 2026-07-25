# Your to-do list — fresh after merging `ernqi` into `ayo`

`ernqi`'s branch (Workstream A — Supabase) is now merged, conflicts resolved, fully regression-tested, and pushed. Real seed data (Maya Chen) exists and the engine code has been verified against it for the first time. Full detail below; skim the bold lines if you're in a hurry.

---

## What the merge actually brought in, and what I did with it

**7 real conflicts, all resolved deliberately (not auto-merged blindly):**
- `lib/types.ts` — kept my `conversation_id` field on `Action` (needed by the engine), added their `SymptomLog` type I was missing.
- `lib/supabase/admin.ts` — **kept mine**, not theirs. Theirs uses the `server-only` package, which I found this session throws unconditionally outside Next's bundler and breaks every standalone test script. Their version would have silently broken all 9 of my engine test scripts if merged in.
- `lib/supabase/client.ts`, `next.config.ts` — trivial, kept mine (functionally identical to theirs).
- `.gitignore` — merged both (kept my organized structure, added their yarn-safety patterns, `*.pem`, `supabase/.temp/`).
- `package.json` — merged dependency lists (their `pg`/`dotenv`/`@types/pg` for `reseed.mjs`, my `@anthropic-ai/sdk`/`ai`/`zod`/`tsx` for the engine; dropped `server-only` since it's not used).
- `package-lock.json` — regenerated for real via `npm install`, never hand-merged.

**Two post-merge fixes needed** (found via full regression, not guessed):
- `lib/mocks.ts` had two mock actions missing the `conversation_id` field — fixed.
- `tsconfig.json` was type-checking `supabase/functions/notice-scan/index.ts` — a **Deno** Edge Function, wrong runtime entirely for our Node/Next config. Excluded `supabase/functions/**`.

**Full regression after all fixes — everything passes:** `tsc --noEmit` clean, `next build` succeeds, and all 9 engine test scripts (notice, guardrails, act, confirm, checkin, red-team, consolidated engine, flow2, webhook) plus a live route check all green.

**Real seed data now exists and I verified engine code against it directly** (read-only, didn't touch A's rows): `pickScheduleDate` and `buildHistoryBlock` both work correctly against the actual Maya Chen patient. Pacing shows today open, tomorrow + day 3 protected, exactly per plan. RLS is genuinely live (tested with the anon key: reads work, writes correctly blocked). There's already a real `proposed` action row in the table, timestamped today — strong evidence A's `notice-scan` cron Edge Function has already fired for real against the live data.

---

## 1. Confirm the `notice-scan` Edge Function is actually deployed and scheduled
I can't check Supabase's deployment/cron status directly (needs the Supabase CLI or dashboard, not the data API key I have). The evidence points to it working (a correctly-shaped `proposed` action already exists, freshly timestamped) — but confirm with A directly: is it deployed, is cron actually configured (Dashboard → Integrations → Cron per `implementation.md` A7), and at what interval? This is the literal "no manual trigger needed" success criterion for Flow 1.

## 2. Get `DATABASE_URL` into `.env.local`
`scripts/reseed.mjs` (from the merge) needs a **direct Postgres connection string**, not the Supabase REST URL/keys already in `.env.local` — it runs raw SQL including a `do $$ ... $$` block that can't go through PostgREST. Find it in Supabase Dashboard → Project Settings → Database (or `supabase/.temp/pooler-url` per the script's own error message) and add it. Once this exists, **anyone can reseed with `npm run reseed`** instead of hand-writing SQL — and I could apply future schema changes myself instead of asking you each time.

## 3. Real-call blocker — still open, your decision from before
Unchanged since last time: Twilio places the call cleanly, ElevenLabs never joins it. Test the browser widget yourself, or upgrade Twilio out of trial. This still blocks a full live demo run and Step 18 rehearsals.

## 4. Deploy to Vercel
Still needed for: attaching the `check_pacing_window` tool to the live agent (schema already confirmed correct, just needs a real URL), and the post-call webhook actually receiving deliveries. Push all `.env.local` vars into Vercel's project settings when you do this, including `DATABASE_URL` if C or A's tooling needs it there too.

## 5. Register the post-call webhook + find the real signing secret
Once deployed: point ElevenLabs' webhook config at `https://<your-url>/api/elevenlabs/webhook`, get the real signing secret, set `ELEVENLABS_WEBHOOK_SECRET`. The signature-verification code is explicitly flagged in the route as unverified against ElevenLabs' actual scheme — check it matches once you have real docs/dashboard access to confirm.

## 6. Merge `angie`'s branch next (Workstream C — frontend)
Not touched this session — you only asked for `ernqi`. Checked read-only: it has real dashboard work (pacing strip, check-in/consent flow, confirmation trail, mock live-call progression) and, predictably, the **same convergent-duplication pattern** — their own `types.ts`, `lib/supabase/*`, `package.json`, scaffold files. Expect the same categories of conflicts as this merge, plus real `app/` component conflicts since they've built actual UI there. Worth doing soon while the resolution pattern is fresh — happy to do this one the same way whenever you're ready.

## 7. Tell A their `conversation_id` migration fix landed via a raw `ALTER TABLE`, not their migration file
Earlier in the build I had you run `alter table actions add column conversation_id text;` directly against the live DB before this merge existed. Now that A's `0001_schema.sql` is merged in, check whether it already includes that column (if A added it independently) or whether the migration file is now out of sync with the live schema — the live DB has it either way, but the **file** should match, or a future fresh migration run will recreate the table without it.

---

## Not blocking you — for awareness only
- `DEMO_RECEIVING_NUMBER` still your own number, confirm before demo day.
- Voice Design for the Kuno voice — not confirmed either way.
- The two providers in the seed (Riverside GP Practice, City Cardiology Clinic) both point at the same demo number — fine for now, just don't be surprised both "practices" ring the same phone.
