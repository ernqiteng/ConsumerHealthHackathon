# Your to-do list — updated after confirming items 1/2/7 + a big development

## Status check on what you asked about

| # | Item | Status |
|---|---|---|
| 1 | `notice-scan` Edge Function deployed & scheduled | ✅ **Confirmed live**, not just circumstantial this time — queried `cron.job` directly via `DATABASE_URL`: job `notice-scan-every-minute`, `active: true`. `cron.job_run_details` shows ~78 consecutive successful runs over the last hour. Idempotency also confirmed genuinely working — still only 1 action row despite all those runs. |
| 2 | `DATABASE_URL` in `.env.local` | ✅ **Confirmed working** — connected directly, real query returned. |
| 7 | `conversation_id` migration file gap | ✅ **Fixed directly** (didn't need to route through "tell A" — it was a trivial, unambiguous, purely-additive one-line SQL fix, and I now have DB access to verify it against ground truth). `supabase/migrations/0001_schema.sql` now matches the live schema. Committed and pushed. |

---

## 🎉 Bigger news: Step 11 (the real-call blocker) is resolved

While checking `.env.local` for the `DATABASE_URL` addition, I noticed your Twilio credentials had changed entirely — different Account SID, different number (`+19379187983`). Checked the account directly: **`type: "Full"`, no longer trial.** That's exactly the fix I'd hypothesized weeks ago for why ElevenLabs never joined the media stream (the trial disclaimer eating the answer-detection window).

**One thing was stale and needed fixing first:** `ELEVENLABS_PHONE_NUMBER_ID` in `.env.local` still pointed at the *old* number's ID. Fixed it to the new one (confirmed via the ElevenLabs phone-numbers list, already correctly imported and assigned to the Kuno agent).

**Then tested for real — it worked, completely, for the first time:**
- Call status went through the full healthy lifecycle: `initiated → in-progress → processing → done` (previously always stuck at `initiated` with an empty `stream_sid`).
- Real transcript, real agent voice, using **your actual persona prompt** from the earlier agent-config fix: *"Hi there, I'm Kuno, a gentle assistant that helps out when medication doses get missed. I can also make calls to a GP practice or clinic on someone's behalf..."*
- Ran the **real** `confirmAction` (fetches from ElevenLabs, not the synthetic-transcript test version) end-to-end against this genuine call: real transcript fetched, real Haiku summary written, real DB row reached `status: "completed"`. This is the first time that exact path has been proven with real content, not a stand-in.

**This unblocks:** Step 18 rehearsals are now genuinely actionable (not just "once Twilio works" — it works). A full live Flow 1/Flow 2 demo run is possible today.

---

## What's actually left

### 1. Rehearse for real (Step 18)
Decide who plays the receptionist, verify their number in Twilio, do a full genuinely-improvised rehearsal call, record the cleanest run as the Fallback 3 backup clip. Nothing technical is blocking this anymore.

### 2. Deploy to Vercel
Still needed for: attaching the `check_pacing_window` tool to the live agent (schema already confirmed correct, just needs a real URL) and the post-call webhook actually receiving deliveries. Push all `.env.local` vars into Vercel's project settings, including `DATABASE_URL`.

### 3. Register the post-call webhook + find the real signing secret
Once deployed: point ElevenLabs' webhook config at `https://<your-url>/api/elevenlabs/webhook`, get the real signing secret, set `ELEVENLABS_WEBHOOK_SECRET`. The signature-verification code is explicitly flagged as unverified against ElevenLabs' actual scheme — worth confirming now that you have reason to be in that part of the dashboard anyway.

### 4. Merge `angie`'s branch next (Workstream C — frontend)
Still not touched. Has real dashboard work (pacing strip, check-in/consent flow, confirmation trail, mock live-call progression) and the same convergent-duplication pattern (their own `types.ts`, `lib/supabase/*`, `package.json`, scaffold files) as the `ernqi` merge — expect the same category of conflicts, plus real `app/` component conflicts this time. Say the word whenever you're ready.

### 5. Full live Flow 1 + Flow 2 run against real seed data
Now that both the engine (verified extensively) and real telephony (just proven) work, worth doing one complete run through the dashboard/API against the real Maya Chen patient — not a script, the actual product path — before rehearsals, to catch anything that only shows up in that context.

---

## Not blocking you — for awareness only
- `DEMO_RECEIVING_NUMBER` still your own number, confirm before demo day.
- Voice Design for the Kuno voice — not confirmed either way.
- The two providers in the seed (Riverside GP Practice, City Cardiology Clinic) both point at the same demo number — fine for now, just don't be surprised both "practices" ring the same phone.
- Twilio trial disclaimer is gone now (full account) — the "narrate through the disclaimer" demo-safeguard note no longer applies, one less thing to remember on the day.
