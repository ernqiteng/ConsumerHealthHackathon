# Kuno — UI & Frontend Brief (v2 — 3 screens)

This document is for whoever builds the frontend (developer or AI coding agent). Read `description.md` first for full product context — this is the UI-specific spec that sits on top of it. The backend logic (Supabase, Claude reasoning, ElevenLabs/Twilio calling) is already running; this document is scoped purely to what the user sees and how they move through it.

This replaces the earlier 4-screen version of this document. Three screens now, one of which (screen 1) opens *and* closes the demo in two different states.

---

## The brief, pinned down

**Subject:** a chronic-illness patient's health companion, extended with one new capability.
**Audience:** hackathon judges watching a 2-minute recorded demo (and, if selected, a 5-minute live one), and — in spirit — an exhausted, chronically ill patient using this on their phone between appointments.
**The screen's single job:** make it obvious, without narration, that Kuno picks up exactly where Juno stops — and prove the whole thing is real, not staged, through a visible, trustworthy log of what actually happened.

**Format decision:** web app, not native mobile. Built responsive-first for a ~390px viewport, presented inside an on-screen phone-frame container for the demo. This keeps build time realistic while preserving the visual authenticity of "this is a phone app."

---

## Design token system

### Color

**Juno's world (recreate, don't invent) — soft, pastel, reflective:**
- `--juno-flare` `#F6C9C2` (dusty pink — flare/symptom cards)
- `--juno-energy` `#CFE8C9` (soft green — pacing/energy cards)
- `--juno-calm` `#E4D9EF` (lavender — calm/support cards)
- `--juno-sleep` `#D7DEEA` (pale blue — sleep/tracking cards)
- `--juno-neutral-bg` `#FFFFFF`
- `--juno-text` `#2A2620` (warm near-black, matches Juno's own soft register)

**Kuno's signature (new, not a Juno color) — warm, active, "something is happening":**
- `--kuno-accent` `#C97D1E` (warm amber/marigold — distinct from every Juno pastel)
- `--kuno-accent-deep` `#8A5417` (pressed/active states, call-log borders)
- `--kuno-surface` `#FBF3E7` (warm, barely-there tint — Kuno's chat and call screens sit on this, not stark white)

**Shared:** `--success` `#4C8C5B` (confirmation states), `--danger` `#B84A3E` (guardrail/deferral edge cases only, never normal flow).

**Language note:** the patient-facing chat (screen 2) runs in the patient's own language, captioned in English underneath each line. The call (screen 3) runs in English, since that's the language the GP practice operates in. The shift in language between screens is intentional — a small language indicator on each is enough context, no explanation needed.

### Typography

- **Display / headings:** a rounded, friendly sans (Nunito or Quicksand) — matches Juno's own bubbly letterforms. Used on screen 1 only.
- **Body / conversation text:** a plain, highly legible humanist sans (Inter or IBM Plex Sans) — carries all chat and call transcript text.
- **Kuno's signature detail — a monospace face (IBM Plex Mono) for timestamps and call-log metadata only.** This is what makes screen 3 read as a log, not just a chat — deliberate contrast against the softer chat bubble style of screen 2. Don't use the mono face anywhere else.

### Layout

- Single-column, card-based, generous rounded corners (`16-20px`), matching Juno's visual language on screen 1.
- Chat and call screens (2 and 3) are edge-to-edge conversation views, not card grids — the contrast in layout style itself signals "you've left the dashboard, you're in a live exchange now."

### Signature element

**The live back-and-forth transcript itself.** One consistent bubble/side mechanic — Kuno on one side, the other party on the other side, both screens — is what should be recognizable across the whole demo. Screen 3 reuses this exact mechanic from screen 2, with clear labeling differences (see screen 3 spec) so it reads as "the same trustworthy transcription, now logging a different conversation," not a new component.

---

## Presentation container (for the demo)

A centered `393px`-wide frame (iPhone viewport width) on a plain neutral presentation background, rounded corners (`~40px`), thin bezel border, minimal static status-bar row at the top. This is a CSS wrapper for presentation — everything inside is the real responsive web app.

---

## Screen-by-screen spec

### Screen 1 — Landing / home (opens the demo, and returns at the end in an updated state)

- A Juno-style hero: patient's name, greeting, mascot/icon.
- A feature grid recreating Juno's real pillars: **pattern detection, energy pacing (with a live calendar view), symptom tracking, appointment-ready PDFs** — pastel cards, matches Juno's actual visual language closely.
- **Two entry bars, prominent, near the top or bottom of the screen:**
  - **"Chat with Kuno"** — opens screen 2 in text mode.
  - **"Talk with Kuno"** — opens screen 2 in voice mode (same screen, same mechanic, audio input instead of/alongside typed input).
- This screen is shown twice in the demo: once at the start (its normal state), and once at the end (**updated state** — see below).

**Updated state (end of demo, same screen):**
- The calendar/pacing card now shows the new booking, visibly placed around the protected rest day (Wed protected, Thu booked).
- A small **notification/badge** appears (e.g. a dot or "1 update" pill near the top) — this is the moment that closes the loop: the patient didn't have to go looking for the outcome, it's simply there waiting for them back in Juno's world.

### Screen 2 — Chat with Kuno (the patient conversation)

- Minimal, ChatGPT-style layout — mostly empty space, no dashboard chrome.
- Kuno's small logo/avatar fixed on one side of the screen (e.g. left).
- **Live, real-time transcription, back and forth:** as Kuno speaks (or types), its line streams onto the left side of the screen; as the patient responds, their line streams onto the right side. Genuinely live — text appearing as it's produced, not dropped in as a finished block.
- Conversation runs in the patient's own language; a smaller English caption line sits under each bubble.
- Ends on a clear consent beat — Kuno asks if it should call the GP practice, the patient agrees — and that final exchange is the pivot into screen 3.

**Reference dialogue (Yoruba, English caption below each line):**

> **Kuno:** *Se kilode ti o o mu oogun yin ni ojo meji sehin?*
> *Why did you miss your dose the last two days?*

> **Amara:** *Mo gbiyanju lati paṣẹ lori ẹrọ, sugbon o ni pe mo nilo "medication review" kan. Ko si nkankan ti o so bi mo se le se e, ati agbara mi ko to lati pe won loni.*
> *I tried to order it online, but it said I need a "medication review." It didn't say how to sort it, and I don't have the energy to call them today.*

> **Kuno:** *Mo ye yin — kii se ẹbi yin rara. Eyi maa nsele si opolopo eniyan, ati awon ile-iwosan ko sábà maa n so bi a se le tesiwaju.*
> *I understand — that's really not on you. This happens to a lot of people, and practices often don't explain how to move it forward.*

> **Kuno:** *Se e fe ki n pe won fun yin bayii, ki n si so fun yin ni kete ti mo ba ti pari?*
> *Would you like me to call them for you now, and let you know as soon as it's sorted?*

> **Amara:** *Ẹ jọ̀ọ́, ẹ ṣe é.*
> *Please, go ahead.*

> **Kuno:** *O daa — mo n pe won bayii.*
> *Okay — calling them now.*

### Screen 3 — The call log (Kuno ↔ receptionist)

- Reuses the exact transcript mechanic from screen 2 — same live, back-and-forth, streaming bubble pattern — so it's instantly recognizable as "the same honest transcription," now logging a different conversation.
- **Clear, deliberate differences from screen 2** so it reads unmistakably as a call log, not another chat: a header showing who's being called (GP practice name) and a live call timer (monospace), a small live/recording indicator, and the second party labeled "Receptionist" rather than the patient's name/avatar.
- Entirely in English.
- This screen is your trust artifact — it's proof, visible to both the patient and the judges, that nothing was said on the call that wasn't grounded in the actual conversation and data. Give it real visual weight; don't let it feel like a decorative afterthought.

**Reference dialogue:**

> **Kuno:** "Hi, I'm calling on behalf of one of your patients — her repeat prescription is being blocked and needs a medication review booked. Could you help with that?"

> **Receptionist:** "Of course, I can help with that. Can I take the patient's full name and date of birth first?"

> **Kuno:** "Yes — Amara Chen, date of birth 14th of March, 1994."

> **Receptionist:** "Thank you. And which medication is this in relation to?"

> **Kuno:** "Hydroxychloroquine — it's for her lupus, and it's a long-term repeat."

> **Receptionist:** "Got it — so that's Amara Chen, hydroxychloroquine, flagged for a medication review before the repeat can be reissued. Let me see what we've got... I've got Wednesday at 11am, would that work?"

> **Kuno:** "Actually, Wednesday's a protected rest day on her end — she's managing a flare and needs that day clear. Do you have anything Thursday instead?"

> **Receptionist:** "Let me check... yes, Thursday 2:15pm is free."

> **Kuno:** "That works well, thank you — I'll confirm that with her now."

- The Wednesday-pushback exchange is the moment the UI should visually tie back to screen 1's pacing calendar if possible (a small inline reference or highlight) — this is the strongest single proof point in the whole demo that Kuno actually read Juno's data before acting, happening live in the call itself rather than only stated afterward.

### Edge case — guardrail/deferral state (build it, don't demo it)

If the screen 2 conversation surfaces something emotional or safety-relevant instead of a logistics barrier, it should branch into a calm, explicit hand-back-to-Juno state rather than proceeding to a call. Won't appear in the recorded demo, but needs to exist — a judge's question ("what if it's not logistics?") should have a real screen to point to.

---

## User workflow (the full path)

1. **Screen 1 (opening state).** Juno-style dashboard, feature grid, two entry bars.
2. **Tap "Chat with Kuno" (or "Talk with Kuno") → Screen 2.** Live conversation begins, patient's own language, captioned. Ends on consent to call.
3. **Pivot → Screen 3.** Same transcript mechanic, now logging the call to the GP practice, in English. Includes the pacing pushback.
4. **Return to Screen 1 (updated state).** Calendar shows the new booking around the protected day; a notification/badge marks that something changed while the patient wasn't watching.

One continuous story, three screens, with screen 1 doing double duty as both the opening and closing beat.

---

## Copy & voice guidelines

- Write from the patient's side of the screen: "Your prescription is being requested," not technical/system language.
- Active voice, consistent verbs.
- Kuno's voice: warm, plain, never clinical, never falsely cheerful.
- English captions under non-English dialogue must be genuine translations, not paraphrases.
- The call log's tone is procedural and calm — it should read as accurate and unembellished, since its whole job is to be trustworthy evidence, not a dramatized retelling.

---

## Technical implementation notes

- **Framework:** Next.js (App Router), Tailwind — tokens above as CSS variables / theme extensions, defined once.
- **State/data:** Supabase client; Realtime subscriptions for the live transcript on screens 2 and 3, and for the updated state on screen 1 (booking + notification) so it reflects without a manual refresh.
- **Streaming:** Vercel AI SDK (or direct streaming from the ElevenLabs/Claude pipeline) to render both screen 2 and screen 3's transcripts token-by-token/line-by-line as they're produced — the "live" feel is load-bearing for the demo, don't fake it with a delayed block render.
- **Voice/text mode toggle:** the two entry bars on screen 1 both route to screen 2's same component; the only difference is whether input is typed or captured via mic — keep this as a prop/mode flag on one component, not two separate screens.
- **No browser storage (localStorage/sessionStorage)** for any patient data — everything persists through Supabase.
- **Motion:** the notification/badge appearing on screen 1's updated state, and the streaming text itself, are the two motion moments worth polishing. Respect `prefers-reduced-motion`.
- **Accessibility floor:** visible keyboard focus states, sufficient contrast on the amber accent against white and the warm surface tint, captions present by default on screen 2 (not an optional toggle).

---

## Non-goals for the frontend

- No real user authentication/login flow — a single seeded patient is all the demo needs.
- No settings/preferences screens, no onboarding flow beyond what's needed to reach screen 1.
- No native mobile build.
- No dark mode.

---

## Demo

### Format 1 — 2-minute recorded submission (decides whether we get a live slot)

| Time | Screen | What's on screen | Voiceover |
|---|---|---|---|
| 0:00–0:15 | 1 (opening) | Juno-style dashboard, feature grid, two entry bars | "Juno gets feedback from chronic patients and feeds it all into a personalised companion." |
| 0:15–0:45 | 2 | Live chat, patient's own language, captioned, ends on consent | "But what happens next?" (spoken as the consent exchange lands) |
| 0:45–1:30 | 3 | Live call log, English, name/DOB → medication → pushback → confirmed | "That's a real call — to a real GP practice, live, on the patient's behalf." |
| 1:30–1:50 | 1 (updated) | Calendar updates, booking appears around the protected day, notification badge | "Booked — scheduled around the rest day Juno already protected. And she doesn't even have to go looking for it." |
| 1:50–2:00 | — | Hold, then logo/name card | "Juno tells you what's wrong. Kuno gets it sorted." |

**Production notes:** caption everything, record the call 3-4 times and cut the cleanest take, keep cuts tight.

### Format 2 — 5-minute live demo (only if selected into the top 5)

| Time | Beat |
|---|---|
| 0:00–0:30 | Hook, spoken live |
| 0:30–1:15 | Screen 1 opening state |
| 1:15–2:30 | Screen 2, full conversation |
| 2:30–4:15 | Screen 3, full live call, real telephony |
| 4:15–4:45 | Screen 1 updated state |
| 4:45–5:00 | Close on the line |

**What changes vs. the recording:** live safeguards matter far more — no second take. Teammate playing receptionist ready and briefed, ElevenLabs web-widget fallback tab open, recorded backup clip cued — per "Live demo safeguards" in the main project description doc.

### Shared rehearsal rule

Decide in advance who talks and who operates the screen. Rehearse with a stopwatch, out loud, at least three times. If Format 2 runs long, trim screen 2 first — it's the most compressible beat without losing the core proof.
