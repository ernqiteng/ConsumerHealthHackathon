# Kuno — full project audit: what's left

Full repo scan against `description.md`'s explicit success criteria and `implementation.md`'s phases, not just an incremental diff. Every claim below was checked against the live system just now (Supabase, the deployed cron job, the real ElevenLabs agent, and the actual component code) — nothing here is assumed from memory.

---

## Scorecard against `description.md`'s own success criteria

### Flow 1 (flagship) — 4 of 5 done
- [x] **Missed-dose pattern triggers a check-in automatically, no manual trigger** — confirmed live: `cron.job` shows `notice-scan-every-minute`, active, running every 60 seconds, ~200+ consecutive successful runs at this point. Idempotent — hasn't created a duplicate action despite running continuously for hours.
- [x] **Check-in branches on the access/cost barrier path end-to-end** — verified repeatedly against real Claude calls, converges correctly within 1–2 turns.
- [x] **Real outbound call placed via ElevenLabs/Twilio, completes** — confirmed with a genuine call: full lifecycle (`initiated → in-progress → processing → done`), real transcript, agent speaking with its actual configured persona (Claude-sonnet-5, not a generic default).
- [x] **Action checked against `pacing_schedule`, visibly reschedules around a protected day** — verified against both synthetic and the real seeded Maya Chen data (today open, tomorrow + day 3 protected).
- [ ] **Confirmation trail entry appears in the UI, live, with the real transcript** — **not done.** The confirmation trail component exists and looks right (`ConfirmationTrail.tsx`), but the whole dashboard (`app/page.tsx`) is wired to `lib/mockApi.ts` — a fully client-side, hardcoded simulation. Checked directly: zero `fetch()` calls, zero Supabase reads, zero references to `/api/checkin` anywhere in `app/page.tsx` or any component. The "call" in `LiveCallView.tsx` is a hardcoded 5-line canned transcript on a `setTimeout`, not a real call. This is the one remaining gap for Flow 1.

### Flow 2 (stretch) — engine done, same UI gap
- [x] **Same engine, not a rebuilt pipeline** — proven by construction: the Flow 2 test script imports the exact same `draftCallBrief`/`assertLogisticsOnly`/`summarizeAndConfirm` functions Flow 1 uses, and adding Flow 2 touched zero files under `lib/engine/`.
- [x] **Urgency signal relayed comes from the mocked `flares` data, not a fresh Claude judgment** — verified: `urgency_wording` traces back to `flare.urgency_signal` verbatim, and a guardrail (`assertUrgencyFromJuno`) throws if it doesn't match.
- [ ] **Same confirmation trail behavior as Flow 1** — same gap as above; the engine produces it correctly, the UI doesn't show it yet.

### Guardrails — both done
- [x] **At least one test case where check-in hands back to Juno rather than resolving it** — 5-case red-team script, all emotionally/safety-relevant inputs correctly trigger immediate handoff with no attempt to help.
- [x] **No code path outputs a clinical recommendation** — verified via the red-team script (zero clinical-content leaks across all 5 adversarial inputs) plus a code-level regex guard (`containsClinicalContent`) as a second layer.

---

## What's actually missing — in priority order

### 1. There is no API route to trigger the real "act" step
Checked directly: `runAction`/`draftCallBrief` (in `lib/engine/act.ts`) are never called from any HTTP route. The only routes that exist are `/api/checkin`, `/api/pacing-window`, and `/api/elevenlabs/webhook` — nothing wraps the actual "patient consented, place the call" step. This needs a new route (e.g. `/api/act`) before the dashboard's "Yes, make the call" button can do anything real. This is a backend gap, not a frontend one — whoever picks this up needs `lib/engine/act.ts`.

### 2. The dashboard is a complete, polished simulation — zero backend wiring
Everything in `app/page.tsx` and its components (`AttentionCard`, `LiveCallView`, `ConfirmationTrail`, `PacingStrip`, `PatientHeader`) runs on `lib/mockApi.ts` and `lib/mocks.ts`. The check-in "conversation" is one hardcoded message with 3 pre-written buttons — not a real streaming exchange with `/api/checkin`. The "call" is a 5-line canned transcript on a timer. This is good, demo-ready-looking UI work, but connecting it to real data/routes is the single biggest remaining task:
- Initial load: read real patient/pacing/actions data from Supabase (server component or client fetch), not `lib/mocks.ts`.
- Live updates: Supabase Realtime subscription on `actions`, not local `useState`.
- Check-in: point `AttentionCard`'s chat at `/api/checkin` (already built, streams via `useChat`-compatible `toUIMessageStreamResponse()`) instead of the canned message.
- Calling: point the "Yes, make the call" button at the new `/api/act` route (see #1) instead of `schedulePrescriptionCall()`.

### 3. ~~Deploy to Vercel~~ — done
Live at `https://kuno-two.vercel.app`. Verified for real: homepage returns real content, and `/api/pacing-window` returns real Supabase data — env vars are correctly set on Vercel. **Still needed on your end:** attach the `check_pacing_window` tool to the live agent using this real URL (it wasn't attached before because there was no public URL to point it at), and add `ELEVENLABS_WEBHOOK_SECRET` to Vercel's project env vars (see #4 below — the value exists now, it just needs to be pasted into the Vercel dashboard).

### 4. ~~Register the post-call webhook + find the real signing secret~~ — done
Registered via `POST /v1/workspace/webhooks`, linked to the agent via `PATCH /v1/convai/settings`, and confirmed live (`post_call_webhook_id` is no longer `null`). Real secret obtained: `wsec_1f3f4a682a4a3e718e4ac646128770534675dfeedf6f7c4b878ed27e90c518aa` — added to `.env.local`. The signature-verification code's scheme (guessed at build time) was checked against a reference implementation and is confirmed correct; hardened to accept multiple `v0=` values in one header. **Your action:** add `ELEVENLABS_WEBHOOK_SECRET=wsec_1f3f4a682a4a3e718e4ac646128770534675dfeedf6f7c4b878ed27e90c518aa` to Vercel's project → Settings → Environment Variables, then redeploy (Vercel doesn't pick up new env vars on an existing deployment without one). Still to actually test: place one real call and confirm the `actions` row updates automatically via the webhook, not just via polling.

### 5. ~~Settle which branch the team keeps building on~~ — done
`main` is the trunk. Everyone builds features on their own branch, then merges back into `main` when a feature's done — `main` is already up to date with everything from `ayo` as of this merge. Don't build directly on `main`; branch off it, merge back into it.

### 6. Once #1 and #2 are done: a full live run through the actual product
Not a script — click through the real dashboard: notice fires automatically → real check-in conversation → real call placed → confirmation trail updates live via Realtime. This is the point where Flow 1's last checklist item actually gets checked off for real.

### 7. Then: rehearsals (Step 18 in `ai.md`)
Receptionist number (+447887806001) is verified in Twilio and already matches what's set on both `providers` rows in Supabase — no DB change needed. Left to do: run a genuinely-improvised rehearsal call, record the cleanest run as a backup clip. Nothing technical blocks this once #6 is done.

---

## Explicitly out of scope — don't build these (per `description.md`'s own non-goals)
No real wearable integration, no AI-calls-AI simulation, no auth/login beyond the single seeded patient, no multilingual/dubbing layer unless both flows are fully working with time remaining, no affordability check unless both flows are done (it's explicitly stretch-tier, same as multilingual).

## Not blocking anyone — for awareness only
- `DEMO_RECEIVING_NUMBER` is still your own number — confirm before demo day.
- Voice Design for a distinct Kuno voice — not confirmed either way.
- Both seeded providers (Riverside GP Practice, City Cardiology Clinic) point at the same demo number — fine, just don't be surprised both "practices" ring the same phone.
- A stray empty `a.py` sits in the repo root — harmless, worth a `git rm` during housekeeping.
- Twilio's on a Full account now — the trial-disclaimer demo-safeguard note in `description.md` no longer applies.
