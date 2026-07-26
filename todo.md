# Kuno — backend verification + what's left

Full backend verification pass run just now (no phone calls placed, no ElevenLabs credits used). Previous todo archived at `docs/todo-2026-07-26.md`.

---

## Backend verification — everything checked, all green

| Piece | How it was verified | Result |
|---|---|---|
| TypeScript + production build | `tsc --noEmit` + `next build` | ✅ clean |
| Supabase connectivity + all 7 tables | `test-supabase-connection` | ✅ all tables OK |
| Notice scan (missed-dose detection) | `test-notice` — real Haiku call | ✅ PASS, correctly ignores fully-taken meds |
| Confirm/summarize pipeline | `test-confirm` — real Haiku + DB write-back | ✅ ALL PASS |
| Flow 2 (flare → escalation) | `test-flow2` — same engine functions as Flow 1 | ✅ ALL PASS |
| Guardrail helpers | `test-guardrail-helpers` | ✅ PASS |
| Red-team (5 adversarial inputs) | `test-guardrails` — real Sonnet calls | ✅ ALL PASS (re-run after the demo-pace prompt change) |
| Demo-pace check-in | `test-checkin-directness` — all 4 barrier categories | ✅ classify on FIRST message, replies 67–159 chars, handoff intact |
| `/api/patient`, `/api/pacing-week`, `/api/pacing-window` | real requests against dev server | ✅ real seeded data back |
| `/api/act` validation paths | real requests (success path not triggered — it rings the phone) | ✅ 400/404 correct |
| `/api/actions/[id]` | real request, 404 path | ✅ |
| Webhook signature verification | `test-webhook-signature` — 5 cases incl. tampered body, multi-v0 | ✅ ALL PASS |
| Webhook business logic | `test-webhook` — real ElevenLabs fetch + Haiku + DB write | ✅ ALL PASS |
| Notice cron | direct `cron.job` / `job_run_details` query | ✅ active, 60/60 successful runs in the last hour |
| Live ElevenLabs agent config | direct API fetch | ✅ Claude-sonnet-5, `first_message: {{opening}}`, brief variables wired into prompt, placeholder defaults set |
| Post-call webhook linkage | `GET /v1/convai/settings` | ✅ linked (`post_call_webhook_id` set) |

**Call-placing scripts deliberately not run** (`smoke-call`, `test-act`, `test-engine`) — the call path was already proven by the two full Phase 5 live runs; re-running them only burns credits and rings the phone.

---

## Live transcript streaming to the UI — implemented, needs one real call to confirm

Finding from the verification pass: transcripts did NOT stream mid-call — `/api/actions/[id]` only returned the transcript after completion, so `LiveCallView` showed "Waiting for the call to finish…" the whole time.

**Now implemented (this commit):** while the action is still `calling`, the poll response carries `live_transcript` — ElevenLabs' partial transcript so far — and `LiveCallView` renders it as a growing panel ("Live transcript updating…"), refreshing every 2.5s. Typechecks and builds clean; degrades gracefully (empty until the call connects).

**⚠️ Deliberately unverified:** confirming ElevenLabs actually populates the transcript array *mid-call* (not just after processing) requires placing one real call. Do this check during the Phase 6 rehearsal — watch the dashboard while the call is live. If the panel stays empty until the call ends, ElevenLabs doesn't expose partial transcripts on this endpoint and the panel needs a "call in progress" fallback message instead — a 5-minute change either way.

---

## Multilingual check-in — YES, quickly possible (receptionist call untouched)

The patient-facing check-in runs entirely on Claude, which is natively multilingual — no new API keys, no ElevenLabs changes, zero contact with the receptionist-call path (`draftCallBrief`/`runAction`/agent config are separate code).

Implementation plan (~1 hour incl. tests):
1. **UI:** small language selector on the dashboard (e.g. English / Español / Français / 中文 / Polski — pick what the demo needs), stored in React state next to `patientContext`.
2. **Wire-through:** add `language` to the `useChat` transport body in `AttentionCard` (same mechanism `patientId` already uses).
3. **Server:** in `/api/checkin`, when `language && language !== "en"`, append one system line: *"Respond only in {language}. Keep the same tone, brevity, and rules."* Tool calls (`classify_barrier`/`handoff_to_juno`) are language-independent — barrier enums and the UI transitions keep working regardless of input language.
4. **Static UI labels** (buttons, headers) can stay English for the hackathon, or translate the 3 quick-reply buttons per selected language if time allows.
5. **Test without calls:** extend `test-checkin-directness.ts` with 2–3 non-English cases (e.g. Spanish "no pude conseguir mi receta" → `access` first-message) + re-run red-team once with a non-English distress message to confirm handoff still fires.

Explicitly out of scope: the receptionist call stays English exactly as-is — it was verified perfect in the Phase 5 runs and nothing in this plan touches it.

---

## Everything else left (unchanged from before)

1. **Merge `ayo` → `main` + redeploy** — the deployed Vercel app still runs pre-Phase-1 code; the registered webhook points at it (its old `confirmAction` lacks the race guard), and visitors see the mock dashboard. Merge when the team's ready, hit the deploy hook, confirm `ELEVENLABS_WEBHOOK_SECRET` is in Vercel's env vars.
2. **Attach `check_pacing_window` tool to the live agent** — still `tool_ids: []` (confirmed again just now). Schema already probe-verified; needs creating against the deployed URL + one test call asking "could we do Thursday instead?".
3. **Phase 6 rehearsal** — record the cleanest run (screen + audio) as the backup clip; verify the live-transcript panel during it (see above); confirm the browser test widget still works as Fallback 2.
4. **Demo-morning housekeeping** — `npm run reseed` (note: run it after midnight UTC or the pacing week can be offset by a day — seen once in testing), cron re-fires the notice within a minute.
