# Kuno
### Juno tells you what's wrong. Kuno gets it sorted.

**Consumer Health Hackathon — Encode Hub — July 25–26, 2026**

---

## The problem

Isaac Tolley, co-founder of Juno, has told the same story every time he's talked about why he built it: patients wait months for appointments, years for a diagnosis, and end up **"having to re-explain your symptoms every time you go to an appointment."** Doctors are expected to understand years of complex health history in a 15-minute visit.

Juno solves the *noticing* half of that problem brilliantly — it connects health records, biometrics, and daily check-ins, spots patterns and flares, and turns weeks of symptom conversation into a one-page PDF a doctor can actually use.

But Juno's own tools stop at the edge of the app. They manage medication logs, symptom tracking, and calendars *inside* Juno — they don't step outside it and act in the real world, where the actual friction lives: calling the GP practice to chase a stuck repeat-prescription authorisation, getting a clinic to actually book you in. The patient still has to do that part alone, tired, and from scratch.

**Chronic illness patients don't struggle to log what's happening to them — Juno already makes that easy. They struggle to get something to happen because of it.** Logging a symptom was never the hard part. Getting a call answered, a prescription renewed, an appointment booked was. That's an *output* problem, not an *input* problem, and it's the one Juno's current tools don't reach.

**That's the gap Kuno closes.**

---

## What Juno does today

Juno is an AI health companion for chronic illness with 150,000+ users, built on research from Oxford and UCL. It's explicitly positioned as a general wellness companion, not a medical device — it doesn't diagnose, treat, or provide medical advice, and it has a published crisis protocol for anything safety-related. Its job is to make the day-to-day of living with a chronic condition less exhausting to manage. Four pillars, all confirmed directly from Juno's own product and founder statements:

| Pillar | What it does |
|---|---|
| 💬 **Personalised advice** | Daily conversation, by voice or text, gives guidance that actually fits the patient's own history and condition — not generic chatbot advice. |
| 📊 **Continuous tracking** | Symptoms, medication, sleep, diet, and schedule are logged automatically through natural conversation. Juno's agents have access to 50+ tools and route across Claude Sonnet, Opus, and Haiku depending on the task. |
| 🔍 **Pattern detection** | Compares new symptoms against the patient's own baseline to surface triggers and flares — changes become explainable and actionable instead of just noise. |
| 📄 **Appointment-ready output** | Turns weeks of tracked conversation into a one-page PDF summary a doctor can use immediately, plus smart message templates that generate personalised notes for doctors, friends, or family based on the patient's own chats, and energy pacing that reshapes the week ahead — adding rest breaks and protecting tomorrow when today's schedule is pushing the patient too hard. |
| 🧘 **Emotional support & community** | Meditation and breathing tools for hard moments, sleep tracking tied to symptoms, and a peer community — "Find people who get it" — connecting patients with 80,000+ others living through the same conditions. |

In short: **Juno is exceptional at understanding a patient's condition, supporting them emotionally, and preparing them for the moments that matter.** Everything it does happens inside the app, on the patient's own data.

---

## How Kuno improves on Juno

Kuno doesn't add a fifth pillar next to these four — it adds the step that comes *after* each one, the step Juno's own tools don't reach because it requires acting in the real world, with a person or institution that isn't using Juno.

| Juno does this... | ...and stops here | Kuno picks it up and does this |
|---|---|---|
| 📊 Logs a missed medication dose | The dose is recorded. Nothing happens next. | Has a short conversation to find out *why* it was missed, then, if it's an access issue, proactively chases the repeat-prescription authorisation with the GP practice before the patient runs out. |
| 🔍 Detects a flare or worsening pattern | A pattern is flagged for the patient to notice. | Takes Juno's own flagged pattern and acts on it — instead of Kuno deciding *where* the patient should go, it relays the urgency/context Juno already detected to the clinic and lets the clinic confirm the right slot, so the clinical judgment stays with Juno's detection and the clinician, not with Kuno. |
| 📄 Generates the appointment-ready PDF | The patient still has to book the appointment and hand the PDF over themselves. | Places the actual call to the clinic, relays the PDF's content live, and comes back with a booked appointment. |
| 💬 Drafts a personalised message for a doctor via smart message templates | The note is written. The patient still has to send it and deliver it themselves. | Delivers that same context directly, live, on a call — the note doesn't just get written, it gets used. |
| 💬 / pacing — reshapes the week to protect rest days | Pacing only governs the patient's *own* schedule. | Checks that same pacing view before taking any action, so a call or booking never lands on a day Juno already flagged as fragile. |

The pattern holds across every row: **Juno gets the patient to the point of knowing what needs to happen. Kuno makes it happen** — and every action it takes is shown back to the patient in a visible confirmation trail, so the handoff from "Juno knows" to "it's done" is never a black box.

---

## What Kuno does

One engine, two places it points. Both run on the same four-step loop:

**Notice (Juno) → Check in (Kuno) → Act (Kuno) → Confirm (Kuno)**

### 1. Keeps you on your meds
Juno already logs when a dose is missed. Kuno notices the pattern and has a short, kind conversation to find out *why* — a disrupted routine, a cost/access barrier, a side effect, or simply not wanting to "bother" the doctor. The literature is clear that non-adherence is rarely just forgetfulness, so a push notification was never going to fix this. Depending on the answer, Kuno acts: nudges gently, escalates to a pharmacist for a side-effect concern, or — for an access/logistics barrier — requests the repeat-prescription authorisation directly from the GP practice before the patient runs out, timed to land around the low-energy day Juno has already carved out for that patient.

### 2. Gets you seen
Juno already detects a flare and generates the appointment-ready PDF, including whatever urgency signal Juno's own pattern detection has already assigned. Kuno doesn't make its own clinical judgment about where the patient should go — it takes Juno's existing output as-is, places a live voice call to the clinic, relays the full context on the patient's behalf, and comes back with an actual booked appointment — not a document the patient still has to hand over and explain themselves.

---

## Why this design, not something flashier

- **It's the founder's own words, verified.** We didn't guess at the pain point — his hackathon brief asks for something that makes healthcare "easier to navigate, improves long-term health outcomes, or solves a painful operational problem." Kuno hits all three through one mechanism, not three separate features.
- **It's evidence-backed, not a hunch.** The NHS's own New Medicine Service — a light-touch human check-in — moved self-reported adherence from 60% to 70% in ten weeks. Kuno automates that exact intervention using data Juno is already collecting.
- **It stays in its lane, not Juno's.** Juno's own onboarding shows it already handles emotional support directly — meditation and breathing tools, and a peer community ("Find people who get it," 80,000+ members) for patients who want to feel less alone. Kuno doesn't touch either. If a check-in surfaces an emotional or isolation need rather than a logistics barrier, Kuno doesn't try to act on it — it hands the moment back to Juno's own community feature, the same way it defers to Juno's crisis protocol for anything safety-relevant. Kuno's job stays narrow on purpose: act in the real world, leave supporting the patient to Juno.
- **It inherits Juno's own boundary.** Juno is explicit that it's a wellness companion, not a medical device, and has a published crisis protocol. Kuno only ever acts on *logistics* — bookings, prescriptions, scheduling — it never makes its own clinical judgment. Where a decision touches clinical urgency (e.g. which care setting a flare warrants), Kuno relays what Juno has already flagged rather than deciding itself. If a check-in surfaces anything safety-relevant, Kuno stops and defers to Juno's existing protocol.
- **It respects Juno's pacing, not just its data.** Juno already reshapes a patient's week to protect low-energy days, built on wearable and biometric signals it ingests directly — Juno connects with Garmin, Fitbit, and other devices to sync HRV, heart rate, and sleep data automatically. Every action Kuno takes is checked against that existing pacing view first, so a phone-call-booked appointment never lands on a day Juno has already flagged as fragile. Kuno doesn't need its own wearable integration — it acts on what Juno's Garmin/Fitbit pipeline has already surfaced, the same way it does with every other Juno signal.
- **Every action is shown, not just logged.** A visible confirmation trail — exactly what was said to the pharmacy or clinic, on the patient's behalf — is part of the demo itself, not buried in a database. For patients who've spent years not being believed, that transparency is the difference between a helpful tool and a black box.

---

## Why you can trust Kuno

Trust is the whole product here — the moment an AI starts acting *for* someone instead of just talking *to* them, trust stops being a nice-to-have and becomes the thing that decides whether anyone would ever actually use this. Four concrete answers, not a vibe:

- **Nothing happens without you seeing it.** The confirmation trail isn't a database log a patient has to go find — it's shown to them directly: exactly what was said, to whom, and what was confirmed. No black box.
- **It never oversteps its lane.** Clinical judgment stays with Juno's own detection and the clinician. Emotional or isolation needs get handed back to Juno's own tools. Kuno only ever acts on logistics — that boundary is enforced, not just claimed.
- **It's not a guess.** The medication intervention mirrors a real NHS trial result (the New Medicine Service, 60%→70% adherence in ten weeks), not a hackathon hunch about what might help.
- **It's real, not staged.** The live demo places a genuine outbound call to a real, unscripted person — not two AI agents performing a rehearsed exchange for the room. If Kuno's going to ask a patient to trust it with a real phone call, the demo has to earn that same trust live.

---

## Real-world use & impact

This isn't a hypothetical extension of a hypothetical product — every piece of it is anchored to something already measured, already paid for, or already said by a real user.

- **The market isn't imagined — Juno already proved it.** Juno has 150,000+ patients globally and $80K MRR with 14,000+ five-star reviews. People are already paying for exactly this category of support, which means Kuno isn't chasing a guess about demand — it's extending a product that's already validated one.
- **The gap comes from real users, not a hackathon assumption.** Juno's own App Store reviews repeatedly cite the exact friction Kuno targets: needing help being assertive with doctors, struggling to remember what to raise at an appointment. Juno gets patients *ready* — the calling, chasing, and following through is still theirs to do alone, and users are already saying so in their own words.
- **The medication intervention has a measured outcome, not a hunch.** The NHS's own New Medicine Service — the closest real precedent to Kuno's check-in — moved adherence from 60% to 70% at ten weeks with a light-touch human check-in. Kuno automates that exact intervention.
- **The cost of the problem is quantified, not vague.** England spends roughly £300M a year on wasted medicine tied to non-adherence, and chronic-disease patients account for half of all GP consultations. A tool that reduces missed doses and closes the referral-follow-through gap is addressing a specific, costed problem, not an abstract one.
- **It's built to actually ship, not just demo.** Kuno deliberately stays in the logistics lane — never diagnosing, never making a clinical judgment call, always deferring to Juno or a real clinician on anything medical. That's the same non-medical-device posture Juno itself operates under, which means this is a plausible real product extension, not something that would need a heavier regulatory pathway to exist beyond the hackathon.

---

## Features

### Core engine (powers both flows)
- **Notice → Check in → Act → Confirm** — a shared four-step loop. Juno handles Notice (already built); Kuno handles the other three.
- **Multi-model routing** — fast/cheap model for lightweight detection checks, stronger model for the actual reasoning and conversation, mirroring Juno's own architecture.
- **Confirmation trail** — every action Kuno takes on a patient's behalf (a call, a request, a booking) is logged and shown back to the patient in plain language, visible on screen, not buried in a database.
- **Pacing-aware action** — before Kuno acts, it checks the patient's existing Juno pacing schedule — itself built on wearable data Juno already syncs from Garmin, Fitbit, and other devices (HRV, heart rate, sleep) — and times the action around protected rest days instead of through them. No separate wearable integration needed; Kuno acts on what Juno's device-sync pipeline has already surfaced, checking the freshest reading available rather than a stale daily flag.
- **Juno-boundary guardrail** — Kuno only ever acts on logistics (bookings, prescriptions, scheduling) and never makes its own clinical judgment — any care-setting or urgency decision comes from Juno's own detection, not from Kuno. Emotional or isolation needs surfaced during a check-in are handed back to Juno's own tools (its calm/support features, its peer community) rather than acted on by Kuno. If a check-in surfaces anything medically or emotionally safety-relevant, Kuno stops and defers to Juno's existing crisis protocol rather than attempting to handle it.

### Flow 1 — Medication adherence (flagship, built to 100%)
- **Missed-dose detection** — surfaces non-adherence patterns from the medication log Juno already keeps.
- **Root-cause check-in** — asks *why* a dose was missed (routine disruption, cost/access, side effects, not wanting to "bother" the doctor) instead of sending a generic reminder.
- **Barrier-routed response** — routes each root cause to the right fix: a gentle nudge for a busy week, a pharmacist escalation for side effects, or a prescription chase for access issues.
- **Repeat-prescription auto-chase** — Kuno's voice agent contacts the GP practice directly to request the repeat-prescription authorisation before the patient runs out (pharmacies dispense against an authorisation, they don't issue one — this is the correct call to make).
- **Affordability check** — flags likely cost/coverage before Kuno proceeds with a request.

### Flow 2 — Appointment handoff (stretch, same engine reused)
- **Flare relay, not flare triage** — Kuno takes the urgency/care-setting signal Juno's own pattern detection has already assigned and acts on it directly, rather than making a fresh clinical judgment of its own.
- **Voice-based clinic handoff** — Kuno's voice agent calls the clinic, relays the patient's Juno-generated summary live, and negotiates a booking around whatever setting Juno already flagged.
- **Appointment-linked prep sheet** — the existing Juno PDF, now attached to a confirmed, booked visit instead of sitting unused.

### Accessibility & trust settings (apply to either flow)
- **Multilingual handoff** — the check-in and call happen in the patient's own language; the clinic/pharmacy side is unaffected.
- **Low-latency voice pipeline** — streamed transcription and speech rather than a serial request chain, so live calls sound like a real conversation instead of a walkie-talkie exchange.

## Sponsor tools — what each one does and why

Every sponsor tool here is doing the specific job it's best at, not filling a box. If any one were removed, a specific part of the demo would stop working — that's the bar we held ourselves to.

### Anthropic — Claude
Claude is the reasoning layer for every step Kuno owns: it works out *why* a dose was likely missed from the check-in conversation, translates Juno's already-flagged flare and urgency signal into the context needed for a booking call (without making its own clinical judgment about where the patient should go), and drafts the exact context relayed on a live call to the GP practice or clinic. Requests are routed across model sizes — a fast, cheap model handles simple detection checks (has a dose been missed, is a pattern present), while a stronger model handles the actual conversation and reasoning — deliberately mirroring the multi-model routing Juno's own team has described using in production. Where time allows, scaffolding is built with Claude Code and Cowork, the same toolchain Juno itself was built on.

### ElevenLabs — Voice AI
ElevenLabs is what makes Kuno's "act" step real rather than simulated as text. It powers the check-in conversation with the patient and the outbound call itself. For the live demo, Kuno places a genuine outbound call over real telephony (Twilio) to a team member acting as the pharmacy/clinic receptionist — so judges hear a real, unscripted negotiation happen live, with no consent or compliance concerns since the person answering is a fully consenting teammate on their own phone. The same voice layer also carries the multilingual setting: the patient-facing side of any conversation can run in their own language while the clinic/pharmacy side is unaffected.

### Supabase — Postgres platform
Supabase holds the state that makes Kuno feel like an extension of Juno rather than a stateless demo: the seeded patient's medication log, symptom timeline, detected flares, existing pacing schedule, and appointment records. This is what lets the "pacing-aware action" feature work — Kuno reads the patient's protected rest days directly from this store before deciding when to act — and what makes the confirmation trail persistent and reviewable rather than a one-off toast message.

### Vercel — Next.js
Vercel ships the app shell: the patient dashboard, the live transcript view during a call, the on-screen confirmation trail, and the pacing visual that shows an action landing around a protected day rather than through it. Fast iteration here matters specifically because the demo depends on visual proof (the pacing view, the live transcript) rather than a slide describing what happened.

### Juno (host, not a tool we call directly)
Juno isn't an API we integrate — it's the product Kuno is deliberately built to extend rather than duplicate. Everything Kuno reads (medication logs, flare detection, the pacing schedule, the appointment-ready PDF) is modeled on data Juno already generates. The project only makes sense in relation to Juno's own stated pillars and founder-articulated pain points, which is why it's listed here alongside the tools rather than as a separate section.

---

## Going deeper on each sponsor track (without touching the story)

Each track prize typically rewards *technical* depth on a specific tool, on top of the overall build. None of the below change what Kuno does or why — they change how well it's built, which is exactly what a sponsor's own judges are scoring for.

**Anthropic track**
- Use Claude's native **tool use / function calling** for every action Kuno takes (checking the pacing schedule, requesting a prescription, drafting call context) rather than parsing free-text output — this is what Anthropic's own judges will be looking for as "real" agentic use, not a single chat completion.
- Use **prompt caching** on the patient's history (symptom timeline, medication log) since it's re-read on every check-in and call — cheaper and faster, and a concrete detail to mention if asked about cost/latency.
- If time allows, structure the check-in and the live-call reasoning as a clean internal handoff (a triage step that passes context to the call-reasoning step) rather than one monolithic prompt — a lighter-weight echo of the "multi-model agents that route across Claude Sonnet, Opus and Haiku" architecture Juno's own team has described, without introducing a second AI agent on the call itself.

**ElevenLabs track**
- Use a **Conversational AI agent with tool calling** (not just TTS) so it can actually query Supabase mid-call (e.g. confirm the pacing window) while talking to the real person on the other end of the line — this is the difference between "we used ElevenLabs for voice" and "we built an ElevenLabs agent," which is what their track prize rewards.
- Design a **consistent Kuno voice** via Voice Design so the assistant has a distinct, recognizable identity across both flows — small effort, reads as polish.
- Build the **low-latency streaming pipeline** flagged earlier here specifically — start Claude's reasoning on partial transcript, stream TTS as tokens arrive. This is the single most visible technical differentiator in a live demo and it's squarely an ElevenLabs-track strength.
- Use the **multilingual/dubbing capability** for the language setting rather than a separate translation call — keeps it inside ElevenLabs' own stack, which matters for their track specifically.

**Supabase track**
- Use **Row Level Security** on the patient tables — genuinely appropriate for health data, costs little to set up, and is exactly the kind of detail Supabase's judges look for over a team that just used it as a generic database.
- Use **Realtime subscriptions** so the confirmation trail and call transcript update live on the dashboard as Kuno acts, instead of a page refresh — turns a backend detail into a visible demo moment.
- Use an **Edge Function** as the actual trigger for the "notice" step (e.g. a scheduled function that scans the medication log for missed-dose patterns) — shows Supabase doing real orchestration work, not just storage.

**Vercel track**
- Use the **AI SDK** for streaming Claude's reasoning into the UI token-by-token during the check-in and triage steps, rather than waiting for a full response — pairs naturally with the ElevenLabs streaming work and is very visible in a live demo.
- Deploy with **Vercel's edge runtime** for the parts of the pipeline sensitive to latency (anything in the live call loop), and mention this specifically if asked about the sub-second voice work — ties two tracks' technical asks to one piece of engineering.

**OpenAI track**
- The core story deliberately mirrors Juno's Anthropic-based stack, so OpenAI isn't part of the main flow — don't force it in and dilute that. If there's a standalone OpenAI-specific bonus prize with its own submission criteria, the lowest-risk way to qualify without touching the storyline is an isolated, clearly-labeled fallback (e.g. Whisper for offline transcription redundancy on the call pipeline) that judges can evaluate on its own merits, separate from the main pitch.

---

## Implementation brief (for the AI coding agent building this)

This section is written for whichever AI coding agent (Claude Code, Cowork, or similar) picks up this document and starts building. Read the sections above for full context — this is the condensed, buildable version of the same thing, plus explicit success criteria.

### One-paragraph context

We're extending an existing product called **Juno** — a real, live AI health companion for chronic illness patients (150,000+ users) that tracks symptoms, medication, and biometrics via daily conversation, detects patterns/flares, generates doctor-ready PDF summaries, and paces the patient's schedule around low-energy days. Juno is excellent at **noticing** things and **preparing** the patient — but its own tools stop at the edge of the app. It never acts in the real world. **Kuno is the product we're building**: it picks up exactly where Juno stops, and takes real-world action — making a real phone call, chasing a prescription — on the patient's behalf. Nothing about Juno itself needs to be built; treat Juno's data (symptom logs, flares, pacing schedule, PDFs) as an existing upstream system whose output Kuno reads and acts on. Seed realistic mock data for it.

### The core engine — build this once, use it twice

Every feature in this project is an instance of the same four-step loop:

```
NOTICE (already exists, from Juno's data) 
  → CHECK IN (Kuno: a short, kind AI conversation to understand context)
  → ACT (Kuno: a real-world action — a phone call, a request)
  → CONFIRM (Kuno: log and display exactly what happened)
```

Build this loop as a reusable engine, not two separate pipelines. Flow 1 and Flow 2 below are two different `notice` triggers and two different `act` targets pointed at the same engine.

### Hard boundaries — enforce these in code, not just in prompts

These aren't style preferences — they're the difference between a coherent product and a scope-creeping one. An implementing agent should treat these as constraints on what gets built, not just how it's worded:

1. **Kuno never makes a clinical judgment.** It never decides whether a symptom is serious, what condition something might be, or which care setting (GP/specialist/urgent care/ER) a patient needs. Any urgency/routing signal it acts on must come from Juno's existing (mocked) output, not from Kuno's own reasoning.
2. **Kuno only acts on logistics** — bookings, prescription authorisation requests, scheduling. Never medical content.
3. **Kuno defers, it doesn't diagnose or counsel.** If a check-in conversation surfaces something emotionally or medically safety-relevant, the correct system behavior is to stop and show a "hand back to Juno" state — not attempt to handle it. Build this as an explicit branch/guardrail check in the check-in logic, not an afterthought.
4. **Every action is visible.** No action (a call placed, a request sent) should ever happen without a corresponding entry a patient could see in a confirmation trail. This should be a first-class data entity, not a log line.
5. **Actions respect Juno's pacing.** Before Kuno's engine executes the `act` step, it must check the patient's existing pacing schedule (mocked, Garmin/Fitbit-sourced in the real Juno) and avoid scheduling actions on a day flagged as protected/fragile.

### Data model (Supabase — build this first)

```
patients        (id, name, conditions[])
symptom_logs    (id, patient_id, timestamp, symptom, severity, notes)
medication_logs (id, patient_id, medication, scheduled_time, taken_boolean, timestamp)
flares          (id, patient_id, detected_pattern, urgency_signal, date_range, summary)
pacing_schedule (id, patient_id, date, protected_boolean, reason)
providers       (id, name, type [gp_practice | clinic], phone_number)
actions         (id, patient_id, type [prescription_chase | appointment_booking], status, 
                  scheduled_for, confirmation_transcript, created_at)
```

Seed `patients`, `medication_logs`, `flares`, and `pacing_schedule` with one realistic synthetic chronic-illness patient (e.g. POTS or long COVID) that already looks like an active Juno user — this seed data is what makes the demo credible, not a cold start.

### Flow 1 — Medication check-in (build this to 100% first, this is the flagship)

1. **Notice:** a scheduled check (Supabase Edge Function or a simple cron-style trigger) scans `medication_logs` for a missed-dose pattern.
2. **Check in:** Claude-driven conversation (voice or text) asks *why* the dose was missed — branch on: routine disruption / cost-access barrier / side effect / reluctance to bother the GP. Tone: gentle, validating — not diagnostic or interrogative.
3. **Act:** depending on the branch — nudge (routine), pharmacist escalation flag (side effect), or a real outbound call via ElevenLabs + Twilio to the GP practice requesting the repeat-prescription authorisation (access barrier). Before placing the call, check `pacing_schedule` for that day and reschedule if it's protected.
4. **Confirm:** write to `actions` with a full transcript/summary, and render it on the dashboard immediately — this must be visible in the UI, not just stored.

### Flow 2 — Appointment handoff (build after Flow 1 is fully working, same engine reused)

1. **Notice:** read a mocked `flares` entry (Juno's output) including its `urgency_signal`.
2. **Check in / reason:** Claude prepares call context from the flare summary — it relays Juno's urgency signal, it does not compute its own.
3. **Act:** ElevenLabs agent places a real outbound call over Twilio to a clinic/GP number (in the demo, a consenting team member's verified number), relays context, negotiates a booking.
4. **Confirm:** same `actions` entry pattern as Flow 1, transcript visible on screen.

### Tech stack mapping

- **Supabase** — all data above, Row Level Security on patient tables, Realtime subscriptions so the confirmation trail/transcript update live in the UI without a refresh.
- **Claude (Anthropic)** — reasoning for the check-in branch logic and call-context drafting, via tool use/function calling rather than free-text parsing wherever the engine needs to take a structured action (e.g. checking pacing, writing to `actions`).
- **ElevenLabs Agents** — the check-in conversation and the outbound call, linked to the Twilio number already purchased and verified for this project.
- **Vercel/Next.js** — dashboard UI: patient timeline, pacing view, live call transcript, confirmation trail. Streaming (Vercel AI SDK) for Claude's reasoning where visible in the UI.

### Implementation decisions — don't re-litigate these, build to them

- **Division of labor on the call:** Claude does the *pre-call* reasoning — branching the check-in, deciding the action, drafting the call context/brief. The ElevenLabs agent's own conversational layer handles the *live* call, with that Claude-drafted brief injected as its system prompt/context for the call. Do not attempt to wire Claude in as the real-time brain of the phone conversation — that's a latency and complexity trap within hackathon time.
- **Check-in modality:** build the check-in as a **text chat in the dashboard first** (simplest, most reliable to demo); voice check-in via the ElevenLabs widget is an upgrade only after both flows pass their success criteria.
- **Claude models:** use **Claude Haiku** (fast/cheap) for the missed-dose/pattern detection checks, and **Claude Sonnet** for check-in conversation reasoning and call-context drafting. This mirrors Juno's own multi-model routing and keeps costs negligible.
- **Affordability check** (listed under Features): treat as a stretch item, same tier as multilingual — a simple flag/lookup shown before the act step, only after both flows meet their success criteria. Do not build it into the critical path.
- **Demo-day calling detail:** the outbound call originates from the US Twilio number (+1 620 407 2700) to a UK verified mobile — UK geo-permissions are already enabled; no code needs to handle number formatting beyond E.164 (`+44...`).

### Environment variables (naming convention to use)

```
ANTHROPIC_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_AGENT_ID=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=+16204072700
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DEMO_RECEIVING_NUMBER=        # verified UK number the demo call goes to
```

All secrets live in `.env.local` (never committed); the same names go into Vercel's environment settings on deploy.

### Success criteria — definition of done

**Flow 1 is done when:**
- [ ] A missed-dose pattern in seed data triggers a check-in automatically (no manual trigger needed in the demo)
- [ ] The check-in conversation correctly branches on at least the "access/cost barrier" path end-to-end
- [ ] A real outbound call is placed via ElevenLabs/Twilio to a verified number and completes
- [ ] The action is checked against `pacing_schedule` and visibly reschedules around a protected day in at least one seeded scenario
- [ ] A confirmation trail entry appears in the UI, live, with the actual call transcript/summary — not a placeholder

**Flow 2 is done when:**
- [ ] The same engine (not a rebuilt pipeline) handles a flare-triggered call
- [ ] The urgency signal relayed on the call comes from the mocked Juno `flares` data, not from a fresh Claude judgment call
- [ ] Same confirmation trail behavior as Flow 1

**Guardrails are done when:**
- [ ] There's at least one test case where a check-in surfaces an emotional/safety-relevant signal and the system visibly hands back to Juno rather than attempting to resolve it
- [ ] No code path allows Kuno to output a clinical recommendation (a specific diagnosis, a "you should have X condition," or an independently-decided care setting)

### Explicit non-goals — do not build these

- No real wearable device integration (Garmin/Fitbit) — mock this data, it's Juno's domain
- No multi-agent (AI-calls-AI) simulation — the call is to a real human
- No multilingual/dubbing layer unless Flow 1 and 2 are both fully working with time remaining
- No user-facing authentication/login system beyond what's needed to demo a single seeded patient
- No production-grade error handling beyond what's needed for the live demo and its fallback paths (see "Live demo safeguards" below)

---

## Setup checklist

Tracking the actual build/infra setup status, separate from the feature build itself.

**ElevenLabs + Twilio (voice pipeline)**
- [x] Twilio account created (trial, £11.27 credit)
- [x] Account SID + Auth Token saved securely
- [x] Twilio number purchased — +1 (620) 407-2700
- [x] Own number verified under Twilio Verified Caller IDs
- [x] UK enabled under Twilio Voice → Settings → Geo Permissions
- [x] ElevenLabs account created
- [ ] **Link Twilio number to ElevenLabs Agent** — import +1 (620) 407-2700 into ElevenLabs' Phone Numbers tab using the Twilio SID/Auth Token, then assign it to the Kuno agent (this replaces Twilio's default demo webhook with the agent)
- [ ] Test call placed end-to-end (ElevenLabs agent → Twilio → own verified number)
- [ ] Teammate identified for demo-day receptionist role, their number verified once decided
- [ ] Full rehearsal call completed with that teammate before judging

**Other build items still open**
- [ ] Supabase schema + seed data
- [ ] Claude triage/check-in reasoning wired up
- [ ] Next.js dashboard shell (pacing view, confirmation trail, live transcript)
- [ ] Flow 1 (medication) working end-to-end
- [ ] Flow 2 (appointment handoff) working end-to-end, after Flow 1 is locked

---

## Live demo safeguards

The live call in step 7 is the single highest-value, highest-risk moment in the demo — real telephony, live judging, one shot. Real is the right choice (it's what earns the trust the judges asked about), but it needs layered fallbacks rather than a single point of failure.

**Primary: real outbound call, over Twilio, to a consenting team member.**
This is what actually runs if everything cooperates — genuine PSTN call, ElevenLabs agent on one end, a teammate playing receptionist on the other, live and unscripted.

**Fallback 1 — pre-verified numbers, tested well before judging.**
Both the calling number and the receiving team member's number are added and verified in Twilio ahead of time (required anyway on a trial account), and a full end-to-end test call is run at least once during the pacing/rehearsal window (hour ~19-20), not for the first time in front of judges.

**Fallback 2 — ElevenLabs web widget, no telephony required.**
If venue WiFi or Twilio itself misbehaves at judging time, the same agent can run through ElevenLabs' browser-based test widget instead — teammate takes the call on a laptop via microphone rather than a phone line. Same live, unscripted conversation, zero telephony dependency. Worth having this tab open and ready as a one-click pivot, not something to set up mid-demo.

**Fallback 3 — a short recorded backup clip.**
If both live options fail, a pre-recorded clip of a full successful call (captured during rehearsal) plays instead, clearly framed as "and here's that same call from our testing earlier" rather than presented as live. Judges respect an honest fallback far more than a demo that visibly breaks and isn't acknowledged.

**One thing to flag proactively, not hide:** a Twilio trial account plays a short trial disclaimer message at the start of the call before the agent speaks. Rather than let it land as an awkward surprise, narrate through it — "that's Twilio's trial disclaimer, the agent picks up right after" — which turns a minor rough edge into a moment that makes the build look more real, not less.

**Decide who plays receptionist before the day, not on it.** Whoever it is should be briefed to genuinely improvise — ask Kuno to repeat something, be slow finding a slot — so the call demonstrates real robustness rather than a rehearsed back-and-forth.

---

## Demo flow

**Flagship (built to 100%, medication flow):**
1. Dashboard opens on a seeded patient — timeline already shows Juno's existing pacing view with a rest day protected.
2. A missed-dose pattern is flagged.
3. Kuno's check-in conversation runs live — root cause surfaces (e.g. access friction).
4. Kuno requests the repeat-prescription authorisation from the GP practice — visibly slotted around the protected rest day, not through it.
5. Confirmation trail appears on screen: exactly what was requested, and confirmation it landed.

**Stretch (same engine, built after the flagship is locked, appointment flow):**
6. A flare is flagged from Juno's pattern detection.
7. Kuno places a real outbound call to a team member acting as the clinic receptionist — live, unscripted, over real telephony — relays context, and books a slot. (See "Live demo safeguards" above for the fallback chain if this doesn't run cleanly live.)
8. Same confirmation trail, same pacing check, same engine — demonstrating extensibility rather than a second feature built from scratch.

---

## One line

**Juno notices. Kuno acts.**