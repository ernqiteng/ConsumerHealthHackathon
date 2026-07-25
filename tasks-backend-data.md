# Workstream A — Backend & Data Platform (Supabase)

**You own:** the Supabase project end-to-end — schema, seed data, RLS, Realtime, the scheduled Edge Function (the automatic "notice" trigger), and the reseed script. You are the source of truth for the data contract.

**You do not touch:** Claude prompts/engine logic (B), ElevenLabs/Twilio (B), UI components (C).

**Why your work matters to the pitch:** Supabase track judges reward RLS on health data, Realtime driving a visible demo moment, and an Edge Function doing real orchestration — all three are yours.

---

## Your interface to the others (freeze by hour ~4)

- The 7 tables below, matching `lib/types.ts` in [implementation.md](implementation.md) exactly (column names are the contract).
- B reads/writes via the **service-role** client (`lib/supabase/admin.ts` — you write this helper).
- C reads via the **anon** client (`lib/supabase/client.ts` — you write this too) and subscribes to Realtime on `actions`.
- Until you're done, B and C work against `lib/mocks.ts` — you also write that file first thing (30 min) so nobody is blocked on you.

---

## Task list (in order)

### A1. Project + clients (hour 0–1)
- Create Supabase project; share URL/anon/service-role keys into `.env.local` (and later Vercel).
- `npx supabase init && npx supabase link --project-ref <ref>`
- Write `lib/supabase/client.ts` (browser, anon) and `lib/supabase/admin.ts` (server-only, service role — assert it's never imported from a client component).
- Write `lib/mocks.ts`: one full fake dataset conforming to `lib/types.ts` (patient, 5 med logs incl. misses, 1 flare, 7 pacing days, 2 providers, 2 sample actions — one completed with a fake transcript, one scheduled with `rescheduled_from` set). **Ship this before the schema** — it unblocks C immediately.

### A2. Schema — `supabase/migrations/0001_schema.sql` (hour 1–2)
```sql
create table patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  conditions text[] not null default '{}'
);

create table symptom_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  timestamp timestamptz not null,
  symptom text not null,
  severity int not null check (severity between 1 and 10),
  notes text
);

create table medication_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  medication text not null,
  scheduled_time timestamptz not null,
  taken boolean not null,
  timestamp timestamptz not null default now()
);

create table flares (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  detected_pattern text not null,
  urgency_signal text not null check (urgency_signal in ('routine','soon','urgent')),
  date_range text not null,
  summary text not null
);

create table pacing_schedule (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  date date not null,
  protected boolean not null default false,
  reason text
);

create table providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('gp_practice','clinic')),
  phone_number text not null
);

create table actions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  type text not null check (type in ('prescription_chase','appointment_booking','pharmacist_escalation','juno_handoff')),
  status text not null default 'proposed'
    check (status in ('proposed','scheduled','calling','completed','handed_back','failed')),
  scheduled_for date,
  rescheduled_from date,
  call_brief text,
  confirmation_transcript text,
  summary text,
  created_at timestamptz not null default now()
);
```
Apply with `npx supabase db push` (or paste into the SQL editor).

### A3. Seed — `supabase/seed.sql` (hour 2–4)
Patient: **Maya Chen**, `{'POTS','chronic fatigue'}`.
- **All timestamps relative**: `now() - interval '3 days'` etc. Never hardcode dates — the demo must reseed cleanly on demo day.
- `symptom_logs`: ~20 rows over 3 weeks. Realistic Juno-style notes ("stood up too fast making tea, HR spiked, sat on kitchen floor 10 min").
- `medication_logs`: propranolol 20mg 2×/day × 21 days. Taken ≈ everything except **3 of the last 5 evening doses** (`taken = false`). Midodrine fully adherent (the control that proves detection isn't a hardcoded yes).
- `flares`: one row, `urgency_signal = 'soon'`, `detected_pattern = 'Resting HR +12bpm and orthostatic symptom severity trending up over 10 days'`, summary written like a Juno PDF paragraph.
- `pacing_schedule`: 7 rows from `current_date`. **`current_date + 1` and `current_date + 3` protected** (reasons: 'Post-flare recovery — Juno pacing', 'Low HRV — Garmin sync'). `current_date + 2` open. This shape guarantees the visible reschedule.
- `providers`: Riverside GP Practice / City Cardiology Clinic — both phone numbers are the literal `DEMO_RECEIVING_NUMBER` value (document that whoever reseeds must substitute it, or read it via a psql variable).

### A4. Reseed script (hour 4)
`package.json`: `"reseed": "psql $DATABASE_URL -f supabase/truncate.sql -f supabase/seed.sql"` (or a small TS script via service role). Truncates `actions` + all patient data, reruns seed. **This gets run between every rehearsal** — make it one command, test it three times.

### A5. RLS — `supabase/migrations/0002_rls.sql` (hour 4–5)
```sql
alter table patients enable row level security;
-- ...same for all 7 tables

create policy "demo read" on patients for select to anon using (true);
-- ...same read policy for symptom_logs, medication_logs, flares,
--    pacing_schedule, providers, actions
-- NO insert/update/delete policies for anon → writes only via service role
```
Talking point for judges: reads are least-privilege for the demo patient; every mutation goes through the server with the service role; in production `using (true)` becomes `using (patient_id = auth.uid())`.

### A6. Realtime (hour 5)
- Dashboard → Database → Replication → add `actions` to the `supabase_realtime` publication.
- Hand C this snippet and verify it fires:
```ts
supabase.channel("actions-feed")
  .on("postgres_changes", { event: "*", schema: "public", table: "actions" },
      (payload) => { /* C renders */ })
  .subscribe();
```

### A7. Edge Function — the automatic Notice trigger (hour 5–8)
`supabase/functions/notice-scan/index.ts` (Deno):
1. Service-role query: for each medication, count `taken = false` in the last 5 days where scheduled_time < now.
2. If count ≥ 3 **and** no open (`proposed`/`scheduled`) action already exists for it (idempotency — the cron fires every minute), call the Next.js `/api/notice` endpoint (B's engine does the Haiku labeling) or insert the `proposed` action directly with the SQL-derived facts and let B's endpoint enrich it. Agree with B by hour 4 which of the two — direct insert is simpler and keeps the Edge Function self-contained; recommend that, with B's Haiku labeling running when the dashboard picks the action up.
3. Deploy: `npx supabase functions deploy notice-scan`.
4. Schedule: Supabase Dashboard → Integrations → **Cron** → every minute, invoke the function over HTTP (pg_cron + pg_net under the hood). Store the function's URL + service key in Vault per the Cron UI.

### A8. Deployment support (hour 16–18, with the team)
- All env vars into Vercel.
- Run `reseed` against production DB; confirm cron is firing in prod (function logs).

---

## Your test gates

- **Gate A (hour ~4):** schema + seed live; the missed-dose SQL returns exactly the 3 propranolol misses and nothing for midodrine; `lib/mocks.ts` shipped.
- **Gate B (hour ~5):** anon key can read everything, cannot write `actions` (prove with a failing insert). Realtime event received in a second tab.
- **Gate C (hour ~8):** with seed loaded and no open actions, the cron creates exactly **one** `proposed` action within a minute — and does not duplicate it on subsequent ticks. Reseed → it happens again.

## Watch out for
- **Idempotency is your #1 bug risk.** A cron that inserts a new action every minute floods the trail mid-demo. Guard on existing open actions.
- Timezones: use `timestamptz` everywhere; the demo is in the UK, Supabase is UTC — pacing dates are `date` type on purpose (no TZ math).
- Don't let anyone hand-edit prod data during rehearsal; everything goes through `reseed`.
