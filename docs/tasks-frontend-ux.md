# Workstream C — Frontend, Dashboard & UI/UX Polish (Next.js on Vercel)

**You own:** the entire dashboard, the check-in chat UI, the pacing view, the live call/transcript view, the confirmation trail, all Realtime client wiring, the Vercel deployment, and the UI/UX polish phase. You are also the demo director — the person who choreographs what the judges see.

**You do not touch:** Supabase schema (A), engine/Claude/ElevenLabs code (B). You consume:
- `lib/supabase/client.ts` + Realtime snippet (from A)
- `/api/checkin` (streaming chat — AI SDK `useChat` compatible), `/api/act`, `/api/call-status` (from B)
- **Until those exist, build everything against `lib/mocks.ts`** (A ships it in the first hour) and a mock API layer (`lib/mockApi.ts` you write: fake streaming chat with `setTimeout`, fake call-status progression `scheduled → calling → completed`). Design the components so swapping mock → live is a one-line import change.

**Why your work matters to the pitch:** the demo depends on *visual proof* — the pacing view showing an action landing around a protected day, the live transcript, the on-screen trail. Judges never see the engine; they see your screen.

---

## Task list (in order)

### C1. Scaffold + design tokens (hour 0–2)
- `create-next-app` per implementation.md (whoever gets there first scaffolds; coordinate).
- Tailwind config with real design tokens before any component:
  - Palette: calm, clinical-but-warm. Soft warm neutral background, near-black ink, **one** confident accent (e.g. deep teal) + a distinct "protected/rest" tint (soft amber) + a "Juno" brand tint for hand-back moments. Explicitly avoid the AI-slop look: no purple gradients, no glassmorphism.
  - Type: one display/one text face (e.g. a humanist sans pairing), generous line-height — this is a health product for exhausted people.
  - Spacing on a 4/8px scale; consistent card radius + soft shadow.
- Install `framer-motion` for the two moments that must animate (pacing reschedule, trail insert). Keep motion subtle everywhere else.

### C2. Dashboard shell (hour 1–4) — against mocks
Single screen, no scrolling during the demo. Layout top→bottom:
1. **Patient header:** Maya Chen, condition chips (POTS, chronic fatigue), "Synced from Juno" badge with last-sync time — sells the "extension of Juno" story instantly.
2. **Pacing strip** (C3).
3. **Attention area:** the active notice/check-in/call card — whatever Kuno is doing right now.
4. **Confirmation trail** (C6).

### C3. Pacing strip — the signature visual (hour 3–6)
- 7-day horizontal band from today. Each day: date, protected days visually shielded (hatched fill or shield icon, amber tint, reason on hover/tap: "Low HRV — Garmin sync").
- Action chips render on their `scheduled_for` day. When an action has `rescheduled_from`, show a ghost chip on the original day and **animate the chip sliding to the open day** with a caption: "Moved off a protected rest day." This is the single most persuasive UI moment in the demo — budget real time and get it smooth (framer-motion `layout` animation).
- Data: `pacing_schedule` + `actions` (mock first, live after Gate A).

### C4. Check-in chat (hour 4–8)
- AI SDK `useChat` pointed at `/api/checkin` (mock streaming endpoint until B's is live — keep the same message shape).
- Streaming tokens, typing indicator, patient input box. Warm microcopy ("Kuno noticed a few missed evening doses — no judgment, just checking in").
- Outcome states rendered as quiet system chips, never raw JSON:
  - `classify_barrier` → "Kuno understood: access barrier — the repeat prescription needs re-authorising."
  - Proposed action card with a single **"Yes, make the call"** confirm button (consent moment — good for the trust story) → calls `/api/act`.
- **Hand-back state (guardrail demo moment):** full-width, warm, visually unmistakable card — Juno tint, not an error style: "This sounds like something Juno's support tools and community are best placed for. Kuno has stepped back and let Juno know." No further chat input.

### C5. Live call view (hour 6–10)
- When an action hits `status: "calling"`: pulsing indicator "On call with Riverside GP Practice", elapsed timer, the Claude-drafted brief shown collapsed ("What Kuno is going to say" — transparency beat).
- Poll `/api/call-status` (or subscribe to the action row via Realtime) and append transcript turns as they arrive, clearly attributed (Kuno vs Receptionist), auto-scrolling.
- Failure state designed, not accidental: "Call couldn't connect — retrying / switch to backup" (this is the on-screen cover for the Fallback 2 pivot).

### C6. Confirmation trail (hour 8–12)
- Reverse-chron timeline of `actions`. Each entry: icon by type, plain-language `summary`, timestamp, status badge, expandable **full transcript** ("Exactly what was said, to whom").
- Subscribe via A's Realtime snippet; new/updated entries animate in (slide+fade, once). **This must update live with no refresh** — it's a Supabase-track scoring moment and a Flow-1 success criterion.
- Empty state: "Nothing yet — Kuno only acts when there's something worth doing."

### C7. Live-data swap + deploy (hour 12–16)
- Gate A passed → swap mocks for Supabase reads (server components for initial data, Realtime for updates).
- B's routes live → swap mock API.
- Deploy to Vercel, env vars in, verify Realtime works on the deployed URL (it's a websocket to Supabase — unaffected by Vercel, but prove it).
- Notice surfacing: dashboard subscribes to `actions` inserts, so the cron-created `proposed` action pops the attention card automatically — **no manual trigger visible anywhere** (success criterion).

### C8. UI/UX polish phase (hour 18–28) — you lead, whole team reviews
Work the checklist in this order (highest demo impact first):
1. **Pacing reschedule animation** — smooth, narratable, repeatable.
2. **Trail entry arrival** — the "it's done" moment must land.
3. **Big-screen pass:** readable at projector distance; bump base font (≥16px, key numbers larger), test at 125% zoom and from 3 meters.
4. **Loading/skeleton states** for every async region — no spinners jumping layout mid-demo.
5. **Microcopy pass:** every string in Kuno's voice — kind, plain, non-clinical. No "Error: undefined". No developer words (fetch, payload, webhook) anywhere on screen.
6. **State choreography:** rehearse the exact click path; kill any state the demo doesn't pass through or make it unreachable-but-safe.
7. **Hand-back + call-failed states** styled deliberately (they may be shown live).
8. **Consistency sweep:** one accent color meaning "Kuno acted", one tint meaning "protected", one meaning "Juno". Icons from a single set (lucide). Delete any component that looks default-Tailwind.
9. **Performance:** first load < 2s on venue WiFi (it's mostly server components + one websocket — keep bundles lean, no heavy chart lib; the pacing strip is hand-built divs).

### ✅ Polish gate (hour ~28)
Someone who didn't build the UI runs the full demo on the projector and can follow every step without narration. Then freeze — no UI changes after this, only reseed + rehearse.

---

## Your test gates
- **Gate 1 (hour ~4):** full dashboard renders from `lib/mocks.ts` — including a completed action with transcript and a rescheduled action on the pacing strip. (You can demo the *look* before any backend exists — useful hedge.)
- **Gate 2 (hour ~8):** mock check-in conversation streams; hand-back state reachable via a mock trigger.
- **Gate 3 (hour ~14):** live data end-to-end on localhost; trail updates from a SQL-inserted action without refresh.
- **Gate 4 (hour ~16):** deployed URL passes the same checks.

## Watch out for
- **Never block on B or A** — the mock layer is your independence; keep interfaces identical so the swap is trivial.
- Realtime channels: subscribe once (in a client component mounted at page level), fan out via context — multiple subscriptions to the same table cause duplicate animations.
- Auto-scroll containment: transcript auto-scroll must not scroll the page (the pacing strip must stay visible during the call).
- Demo runs on venue WiFi: no external fonts at runtime (use `next/font`), no CDN dependencies.
- Keep a keyboard-triggered dev shortcut (e.g. `shift+D`) to jump the UI to any demo state for rehearsal — hidden and disabled in the final freeze build? No: keep it, it's the safety net, just undocumented on screen.
