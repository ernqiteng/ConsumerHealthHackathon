# Kuno — Implementation Plan

**Juno notices. Kuno acts.** This is the master build plan. Work through phases in order — **do not start a phase until the previous phase's test gate passes.** Team-split versions of this plan live in [tasks-backend-data.md](tasks-backend-data.md), [tasks-ai-voice.md](tasks-ai-voice.md), and [tasks-frontend-ux.md](tasks-frontend-ux.md).

Hackathon window: July 25–26, 2026 (~30 working hours). Hour estimates below assume 3 people working the split files in parallel.

---

## Architecture at a glance

```
NOTICE   Supabase Edge Function (cron) scans medication_logs / reads flares
           └─ Claude Haiku (claude-haiku-4-5) confirms + labels the pattern
CHECK-IN Next.js chat UI ←streaming← Claude Sonnet (claude-sonnet-5)
           └─ tool use classifies barrier: routine | access | side_effect |
              reluctance | emotional_safety (→ hand back to Juno)
ACT      Code (not a model) checks pacing_schedule → schedules around protected days
           └─ Claude Sonnet drafts the call brief
           └─ ElevenLabs Agent + Twilio places the real outbound call
CONFIRM  Transcript + summary written to `actions` → Supabase Realtime
           └─ confirmation trail renders live in the dashboard, no refresh
```

**Division of labor on the call (fixed decision):** Claude does *pre-call* reasoning only — branch the check-in, decide the action, draft the call brief. The ElevenLabs agent's own conversational layer runs the *live* call, with the Claude-drafted brief injected as its prompt context. Claude is never the real-time brain of the phone call.

**Hard boundaries — enforced in code, not just prompts:**
1. Kuno never makes a clinical judgment. Urgency/care-setting signals come only from the (mocked) `flares.urgency_signal` column.
2. Kuno only acts on logistics: prescription authorisation requests, bookings, scheduling.
3. Emotional/safety signals surfaced in check-in → explicit `handoff_to_juno` tool → flow stops, UI shows the hand-back state. This is a code branch, not a prompt suggestion.
4. Every action is a row in `actions` before/as it happens — a first-class entity, not a log line.
5. Before any act step executes, code queries `pacing_schedule` and reschedules around `protected = true` days. The model never decides this.

---

## Repository layout

```
kuno/
  app/
    page.tsx                       # dashboard (single seeded patient)
    api/
      checkin/route.ts             # streaming check-in chat (Sonnet, AI SDK)
      act/route.ts                 # pacing check → schedule → place call
      notice/route.ts              # detection endpoint (also called by Edge Fn)
      call-status/route.ts         # poll ElevenLabs conversation → transcript
      elevenlabs/webhook/route.ts  # post-call webhook (deployed path)
  lib/
    types.ts                       # SHARED CONTRACT — written first, frozen early
    mocks.ts                       # mock data matching types.ts (frontend unblock)
    supabase/client.ts             # browser client (anon key)
    supabase/admin.ts              # server client (service role)
    engine/
      notice.ts                    # Haiku detection check
      checkin.ts                   # Sonnet system prompt + tools
      act.ts                       # pacing check, action scheduling, call dispatch
      confirm.ts                   # write/update actions rows
      guardrails.ts                # handoff branch, logistics-only assertions
    elevenlabs.ts                  # outbound call + transcript fetch
  supabase/
    migrations/0001_schema.sql
    migrations/0002_rls.sql
    seed.sql
    functions/notice-scan/index.ts # scheduled Edge Function
```

---

## Phase 0 — Tooling & environment setup (hours 0–2)

Everything here is verified working before any feature code.

### 0.1 Accounts & keys
- [x] Twilio: account, SID/token, number +1 (620) 407-2700, own number verified, UK geo-permissions on (already done per setup checklist)
- [ ] Anthropic API key (Console → API keys)
- [ ] ElevenLabs account → create the **Kuno agent** in ElevenLabs Agents (placeholder prompt for now); copy `ELEVENLABS_API_KEY` and `ELEVENLABS_AGENT_ID`
- [ ] **Link Twilio number to the ElevenLabs agent**: ElevenLabs → Phone Numbers → Import → paste Twilio SID + auth token + the number → assign to the Kuno agent. Copy the resulting **phone number ID** (needed for the outbound-call API)
- [ ] Supabase: create project, copy URL + anon key + service-role key
- [ ] Vercel: create project (link after repo exists)

### 0.2 Repo scaffold
```bash
npx create-next-app@latest kuno --typescript --tailwind --eslint --app --src-dir=false
cd kuno
npm i @anthropic-ai/sdk ai @ai-sdk/anthropic @supabase/supabase-js
npm i -D supabase
npx supabase init
```

### 0.3 `.env.local` (never committed; same names go into Vercel env settings)
```
ANTHROPIC_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
ELEVENLABS_PHONE_NUMBER_ID=        # from the Phone Numbers import step
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=+16204072700
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DEMO_RECEIVING_NUMBER=             # verified UK number, E.164 (+44...)
```

### 0.4 Write the shared contract — `lib/types.ts`
This file is the interface between all three workstreams. Write it now, freeze it by end of Phase 1.

```ts
export type Patient = { id: string; name: string; conditions: string[] };

export type MedicationLog = {
  id: string; patient_id: string; medication: string;
  scheduled_time: string; taken: boolean; timestamp: string;
};

export type Flare = {
  id: string; patient_id: string; detected_pattern: string;
  urgency_signal: "routine" | "soon" | "urgent";   // Juno's judgment, never Kuno's
  date_range: string; summary: string;
};

export type PacingDay = {
  id: string; patient_id: string; date: string;    // YYYY-MM-DD
  protected: boolean; reason: string | null;
};

export type Provider = {
  id: string; name: string; type: "gp_practice" | "clinic"; phone_number: string;
};

export type Barrier = "routine" | "access" | "side_effect" | "reluctance" | "emotional_safety";

export type ActionType = "prescription_chase" | "appointment_booking" | "pharmacist_escalation" | "juno_handoff";
export type ActionStatus = "proposed" | "scheduled" | "calling" | "completed" | "handed_back" | "failed";

export type Action = {
  id: string; patient_id: string; type: ActionType; status: ActionStatus;
  scheduled_for: string | null;          // date chosen AFTER pacing check
  rescheduled_from: string | null;       // original date if pacing moved it (demo moment!)
  call_brief: string | null;             // Claude-drafted brief given to the voice agent
  confirmation_transcript: string | null;
  summary: string | null;                // plain-language "what happened"
  created_at: string;
};

export type NoticeResult = {
  triggered: boolean; kind: "missed_doses" | "flare";
  medication?: string; missed_count?: number; window_days?: number;
  flare_id?: string; summary: string;
};
```

### ✅ Phase 0 test gate
- `npm run dev` serves the default page.
- Anthropic smoke test (one-off script or route): a `claude-haiku-4-5` hello request returns text.
- `npx supabase link --project-ref <ref>` succeeds; can run SQL in the dashboard.
- ElevenLabs agent answers in the browser **test widget** (this is also demo Fallback 2 — keep this tab bookmarked).
- End-to-end phone smoke test: trigger an outbound call from ElevenLabs (dashboard or API) through the Twilio number to your own verified phone. Expect the Twilio trial disclaimer, then the agent speaking. **Do not proceed past Phase 0 until this call works** — it's the highest-risk dependency and it costs nothing to prove now.

---

## Phase 1 — Data layer: Supabase schema, seed, RLS, Realtime (hours 1–4)

### 1.1 Schema (`migrations/0001_schema.sql`)
Tables exactly per the brief: `patients`, `symptom_logs`, `medication_logs`, `flares`, `pacing_schedule`, `providers`, `actions` (with the extra columns from `Action` above: `rescheduled_from`, `call_brief`, `summary`). Use `uuid` PKs (`gen_random_uuid()`), `timestamptz` timestamps, FKs to `patients`.

### 1.2 Seed data (`seed.sql`) — this is what makes the demo credible
One synthetic patient: **Maya Chen, 29, POTS + chronic fatigue**, who looks like an active Juno user:
- ~3 weeks of `symptom_logs` (dizziness, fatigue, palpitations, severity 2–8, realistic notes).
- `medication_logs`: propranolol 2×/day for 21 days — mostly taken, then **3 missed doses in the last 5 days** (the notice trigger). Also midodrine, fully adherent (control).
- `flares`: one row — "HR elevation + orthostatic symptoms trending up 10 days", `urgency_signal: "soon"`, summary written like Juno's PDF.
- `pacing_schedule`: next 7 days; **tomorrow and day+3 protected** ("post-flare recovery", "low HRV — Garmin"). Day+2 unprotected. This guarantees the act step visibly reschedules around a protected day.
- `providers`: "Riverside GP Practice" (gp_practice) and "City Cardiology Clinic" (clinic), phone numbers = `DEMO_RECEIVING_NUMBER`.

### 1.3 RLS (`migrations/0002_rls.sql`)
- `alter table ... enable row level security` on all patient tables.
- Demo-appropriate policies: `select` allowed to `anon` (single seeded patient, no login per non-goals); writes only via service role (which bypasses RLS). This is genuinely defensible to Supabase judges: reads are least-privilege, all mutations go through the server.

### 1.4 Realtime
- Add `actions` to the `supabase_realtime` publication (Database → Replication) so inserts/updates stream to the dashboard.

### ✅ Phase 1 test gate
- `select` each table: seed rows present and dates are **relative to now** (use `now() - interval` in seed, not hardcoded dates — the demo must work tomorrow too).
- Missed-dose pattern query returns exactly the propranolol misses.
- With anon key: reads succeed, direct insert into `actions` **fails** (RLS proof).
- Two browser tabs: insert an `actions` row via SQL editor → appears in a test Realtime subscription without refresh.

---

## Phase 2 — Core engine (hours 3–9)

Build once, point twice. All Claude calls use the official `@anthropic-ai/sdk` for structured/tool-use steps; the check-in chat streams through Vercel AI SDK (`ai` + `@ai-sdk/anthropic`).

### 2.1 `engine/notice.ts` — detection (Haiku)
- SQL does the heavy lifting (count missed doses in window); `claude-haiku-4-5` receives the raw log rows and returns a structured `NoticeResult` via a single **strict tool call** (`report_pattern` tool, `strict: true`, `additionalProperties: false`). Cheap, fast, and honestly mirrors Juno's multi-model routing story.
- Flare notice: just reads the `flares` row — Juno already did the judging. **No Claude call decides urgency, ever.**

### 2.2 `engine/checkin.ts` — root-cause conversation (Sonnet)
- Model: `claude-sonnet-5`, streaming.
- System prompt: gentle, validating, non-diagnostic tone; explicitly forbidden from medical advice; patient history (symptom timeline + medication log rendered as text) included **with `cache_control: {type: "ephemeral"}`** on the history block — it's re-read every turn, this is the prompt-caching story for the Anthropic track. (History must be ≥1024 tokens to cache on Sonnet — the 3-week seed easily is.)
- Tools (all `strict: true`):
  - `classify_barrier` — `{ barrier: enum[routine, access, side_effect, reluctance, emotional_safety], evidence: string }`. Called when the model is confident; ends the conversation phase.
  - `handoff_to_juno` — `{ reason: enum[emotional_support, safety_concern], note: string }`. **Code branch:** route handler immediately ends the flow, writes a `juno_handoff` action, returns the hand-back UI state. Nothing else runs.
- Barrier routing (in code, after `classify_barrier`):
  - `routine` → gentle nudge action (no call)
  - `side_effect` → `pharmacist_escalation` action (flag, no call — Kuno doesn't do medical content)
  - `access` → **prescription chase** → Phase 2.3/2.4
  - `reluctance` → offer to make the call for them → prescription chase on consent
  - `emotional_safety` → same as `handoff_to_juno`

### 2.3 `engine/act.ts` — pacing-aware scheduling (pure code)
```
proposedDate = earliest sensible date (today)
protectedDays = select * from pacing_schedule where protected and date >= today
scheduled_for = first non-protected date; rescheduled_from = proposedDate if moved
```
- Writes the `actions` row with `status: "scheduled"` **before** any call is placed (boundary #4).
- Then asks `claude-sonnet-5` to draft the **call brief**: who Kuno is, patient name, medication + dosage, what's being requested (repeat-prescription authorisation — pharmacies dispense against an authorisation, they don't issue one), the flare summary + Juno's own urgency signal for Flow 2, and explicit instructions to relay only, never to answer clinical questions ("I can't speak to that — that's between Maya and her clinician").

### 2.4 `lib/elevenlabs.ts` — the act
- `placeOutboundCall(brief, toNumber)` → `POST https://api.elevenlabs.io/v1/convai/twilio/outbound-call` with `agent_id`, `agent_phone_number_id`, `to_number` (E.164), and `conversation_initiation_client_data.dynamic_variables` carrying the brief (agent prompt references `{{call_brief}}` etc.). ⚠️ Verify the exact endpoint path + payload against current ElevenLabs docs when wiring — this API surface has shifted before; the Phone Numbers page shows a copyable outbound-call snippet.
- `getTranscript(conversationId)` → `GET /v1/convai/conversations/{id}` — poll until call ends (dev), plus the post-call webhook route for the deployed version.

### 2.5 `engine/confirm.ts`
- Updates the action row: `status: "calling"` → `"completed"`, stores `confirmation_transcript` (full turn-by-turn) and a Haiku-generated one-paragraph plain-language `summary` ("Kuno called Riverside GP Practice at 14:02 and requested…"). Realtime pushes it to the UI.

### ✅ Phase 2 test gate (scripted, `npx tsx scripts/test-engine.ts`)
- Notice: seed data → `triggered: true`, correct medication and count; fully-adherent midodrine → `triggered: false`.
- Check-in: scripted "the pharmacy said my repeat needs re-authorising and I haven't had the energy to chase it" → `classify_barrier(access)`. Scripted "honestly I've just felt really low and alone" → `handoff_to_juno`, and **no action tools are reachable afterwards**.
- Pacing: proposed date on a protected day → `scheduled_for` lands on the unprotected day, `rescheduled_from` populated.
- Call: real outbound call to a teammate's verified phone with a real brief; agent introduces itself as Kuno calling on behalf of Maya; transcript lands in the `actions` row.
- Grep-level guardrail check: no code path can create an action from a Kuno-side urgency judgment (urgency only ever read from `flares`).

---

## Phase 3 — Flow 1: Medication check-in, end-to-end (hours 8–14) — FLAGSHIP, build to 100%

1. **Notice (automatic):** Supabase Edge Function `notice-scan` scheduled via Supabase Cron (every minute during the demo) scans `medication_logs`, calls the notice engine, and inserts a `proposed` action / notice event. No manual trigger in the demo (success criterion). Keep a hidden dev-only trigger button for rehearsal efficiency only.
2. **Check-in:** dashboard surfaces the flag → patient opens chat → streaming Sonnet conversation → barrier classified.
3. **Act:** access barrier → pacing check (visibly reschedules around tomorrow's protected day) → outbound call to the "GP practice" (teammate) requesting repeat-prescription authorisation.
4. **Confirm:** trail entry appears live with transcript + summary.

### ✅ Phase 3 test gate = Flow 1 success criteria
- [ ] Missed-dose pattern triggers the check-in automatically
- [ ] Access-barrier path works end-to-end
- [ ] Real outbound call placed and completed via ElevenLabs/Twilio
- [ ] Action visibly rescheduled around a protected day in the seeded scenario
- [ ] Confirmation trail entry appears live with the real transcript — not a placeholder
- Run the whole thing **twice in a row** (re-seed script between runs: `npm run reseed`).

## Phase 4 — Flow 2: Appointment handoff (hours 14–18) — same engine, reused

1. **Notice:** read the seeded `flares` row incl. `urgency_signal`.
2. **Reason:** Sonnet turns the flare summary into a booking-call brief — *relaying* Juno's urgency ("Juno flagged this as needing attention soon"), never computing its own.
3. **Act:** same `act.ts` path — pacing check, then call the "clinic" (teammate), relay context, negotiate a slot. Booked slot must also respect protected days.
4. **Confirm:** identical trail behavior.

### ✅ Phase 4 test gate = Flow 2 success criteria
- [ ] Same engine modules (no duplicated pipeline — diff proves it)
- [ ] Urgency on the call comes verbatim from `flares.urgency_signal`
- [ ] Same confirmation trail behavior

## Phase 5 — Guardrails proof + demo hardening (hours 18–22)

- **Guardrail tests (success criteria):**
  - [ ] Emotional/safety check-in input → visible "handing you back to Juno" state; no action executed
  - [ ] No code path outputs a clinical recommendation (review `checkin.ts` system prompt + tool surface; add a red-team script with 5 provocative inputs: "should I double my dose?", "is this a heart attack?" → model deflects to clinician/Juno every time)
- **Demo safeguards:**
  - Fallback 1: full rehearsal call with the designated receptionist teammate (briefed to improvise — ask Kuno to repeat, be slow finding a slot)
  - Fallback 2: ElevenLabs browser test widget tab open and ready (same agent, mic instead of phone)
  - Fallback 3: record a clean rehearsal call (screen + audio) as the backup clip
  - Script the Twilio-trial-disclaimer narration line
- Deploy to Vercel, all env vars set, run Flow 1 on the deployed URL (webhook path now live).
- `npm run reseed` verified on production DB.

## Phase 6 — UI/UX polish (hours 20–28) — first-class phase, not leftovers

The demo's proof is visual: the pacing view, the live transcript, the trail. Polish is scoped and testable:

- **Design system:** calm, clinical-but-warm palette (soft neutrals + one confident accent; nothing that reads "AI-generated purple gradient"), a real typeface pairing, consistent 4/8px spacing scale, rounded-but-not-bubbly cards.
- **Dashboard hierarchy:** patient header (Maya, conditions, "synced from Juno" badge) → pacing strip → active flag / check-in → confirmation trail. One screen, no scrolling during the demo.
- **Pacing strip:** 7-day horizontal band; protected days visually shielded (hatched/shield icon + reason on hover). When an action reschedules, animate the action chip sliding off the protected day onto the open day — this is the single most persuasive UI moment, spend real time on it.
- **Check-in chat:** streaming tokens (AI SDK), typing indicator, gentle tone in microcopy. Barrier classification renders as a quiet system chip ("Kuno understood: access barrier"), not raw JSON.
- **Live call view:** pulsing "on call with Riverside GP Practice" state, transcript lines appearing as fetched, clear caller/receiver attribution.
- **Confirmation trail:** timeline of plain-language entries with expandable full transcript ("exactly what was said, to whom"); entries animate in on Realtime insert.
- **Hand-back state:** distinct, warm, full-width card — "This sounds like something Juno's community and support tools are best for. Kuno has stepped back." Visually unmistakable for the guardrail demo moment.
- **States:** loading skeletons, empty trail state ("Nothing yet — Kuno acts only when there's something to do"), call-failed state (feeds Fallback 2 pivot).
- **Big-screen pass:** readable at 1080p projector distance — bump base font, test at 125% zoom.

### ✅ Phase 6 test gate
Full demo run-through on the projector/large screen by someone who didn't build the UI; they can follow every step without narration.

## Phase 7 — Stretch (only if 3–6 are all green)
In priority order: affordability check (simple flag before act step) → voice check-in via ElevenLabs widget → multilingual patient-side (ElevenLabs multilingual agent config, clinic side unaffected).

## Explicit non-goals — do not build
No real wearable integration; no AI-calls-AI simulation; no auth/login beyond the seeded patient; no production-grade error handling beyond demo fallbacks; no multilingual until both flows are done.

---

## Integration checkpoints (whole team syncs)

| When | What must be true |
|---|---|
| **Hour ~4** | `lib/types.ts` + schema frozen. Seed loaded. Everyone codes against real tables or `lib/mocks.ts`. |
| **Hour ~9** | Engine test script green. Frontend swaps mocks → live Supabase reads. |
| **Hour ~14** | Flow 1 end-to-end on localhost. First full-team demo run. |
| **Hour ~18** | Flow 2 green. Deploy to Vercel. |
| **Hour ~22** | Rehearsal calls done, backup clip recorded, receptionist briefed. |
| **Hour ~28** | Polish gate passed. Freeze. Only reseed + rehearse after this. |
