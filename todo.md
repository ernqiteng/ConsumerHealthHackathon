# Kuno — what's left

Updated after wiring multilingual check-in and running the full `calls.md` scripted test — a real Yoruba check-in followed by a real receptionist call. Previous todo archived at `docs/todo-2026-07-26.md`.

---

## This session's real test call — matched calls.md exactly

Ran the whole story for real: dashboard → Yoruba check-in (patient's actual line from `calls.md`) → access barrier classified → real call to the receptionist. Transcript, word for word:

- Kuno introduced itself correctly, asked for reception.
- Receptionist asked for name + DOB → Kuno said **"Amara Chen, date of birth 14th of March, 1994"** — exact match to the script, sourced from real DB data via a dedicated dynamic variable, not paraphrased by Claude.
- Correctly named hydroxychloroquine when asked.
- Receptionist offered **Wednesday 11am** → Kuno called `check_pacing_window` live, found it protected, declined, asked for the next date.
- Receptionist offered **Thursday 2:15pm** → checked again, found it open, accepted and confirmed.
- Confirmation Trail showed the real transcript and an accurate summary within seconds of the call ending.

This is dynamic, not hardcoded — the pacing tool made real API calls against real data; a different protected day would have produced a different (still correct) negotiation.

**Two real bugs found by this call and fixed:**
1. `formatTranscript` rendered tool-call-only turns (ElevenLabs' `message: null`) as literal `"Kuno: null"` lines — filtered out now.
2. **Live transcript streaming — confirmed NOT to work mid-call.** The `live_transcript` panel stayed empty for the entire ~135s of live conversation; ElevenLabs doesn't populate the transcript until the call is fully done, not incrementally. `LiveCallView`'s messaging was overclaiming ("Live transcript updating…") — now says "the transcript will appear here once it's finished," which is what actually happens. The render path for a live transcript is still in place in case ElevenLabs changes this later, but don't expect it to show anything during a real call today.

---

## Multilingual check-in — done (receptionist call untouched)

Yorùbá is the current default (switchable in the header dropdown; add Chinese or anything else to `lib/languages.ts`'s three lists — openers, quick replies, UI strings). `/api/checkin` adds one conditional instruction for non-English: reply only in that language, same rules, but keep tool-call evidence in English for internal review. Verified Claude-only (`scripts/test-checkin-multilingual.ts`) for both Yoruba and Chinese, then confirmed live in the real test call above.

---

## Everything else left

1. **Merge `ayo` → `main` + redeploy.** The deployed Vercel app is now several commits behind — it doesn't have the multilingual check-in, the DOB/pacing-tool work, the confirmation-trail race-condition fix, or the `null`-transcript fix. The registered post-call webhook also still points at this stale deployment. Merge when the team's ready, hit the deploy hook, confirm `ELEVENLABS_WEBHOOK_SECRET` is set in Vercel.
2. **Rehearsal recording.** Everything technical is proven — this session's test call was effectively a full rehearsal already. Left: do it once more deliberately with screen + audio recording running, as the backup clip.
3. **Demo-morning housekeeping** — `npm run reseed` (run it after midnight UTC or the pacing week can shift by a day — seen once in testing), cron re-fires the notice within a minute. Both providers still point at the same demo number.
4. **Decide on demo language** — Yorùbá is wired and proven; flip the header dropdown to Chinese (or add another language to `lib/languages.ts`) whenever that decision is made, no code changes needed beyond adding translated strings if it's a language not yet in the file.
