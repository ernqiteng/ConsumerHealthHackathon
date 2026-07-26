# ElevenLabs — account switch-over guide

Use this if we run out of ElevenLabs credits and need to move the Kuno voice agent onto a teammate's account. It covers: every key/ID you need to collect, where to find each one in the dashboard, and how to rebuild our exact agent configuration (persona prompt, dynamic variables, tool, webhook) from scratch on the new account.

**Do not commit real key values anywhere** — `.env.local` is already gitignored; keep it that way and never paste real secrets into this file, a PR, or Slack. This doc documents *where things live*, not the values themselves.

---

## 1. What you need to collect from the new account

| Env var | What it is | Where to find it |
|---|---|---|
| `ELEVENLABS_API_KEY` | Personal API key for all REST calls | Dashboard → **Profile / API Keys** (top-right avatar menu) → create a new key. Needs Convai read/write scope. |
| `ELEVENLABS_AGENT_ID` | ID of the recreated Kuno agent | Dashboard → **Agents** → open the Kuno agent → the ID is in the URL (`/agents/<id>`) and on the agent's settings page. Set after Section 2. |
| `ELEVENLABS_PHONE_NUMBER_ID` | ID of the imported Twilio number *as known to ElevenLabs* (not the raw phone number) | Dashboard → **Phone Numbers** → the imported number's detail page. Set after Section 3. **Changes every time the number is re-imported** — don't reuse an old value. |
| `ELEVENLABS_WEBHOOK_SECRET` | HMAC secret ElevenLabs signs post-call webhook payloads with | Returned once, at webhook-creation time (Section 6) — `wsec_...`. Copy it immediately; it's not re-shown later. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | Unchanged — these are ours, not the friend's. Only re-enter them when re-importing the number into the new ElevenLabs account (Section 3). | Twilio Console → Account → API keys & tokens. **Use Auth Token, not the API Key/Secret pair** — they look similar and it's an easy mix-up (bit us once during original setup). |

Once collected, drop the real values into `.env.local` (repo root, gitignored) under the same variable names — nothing in the code needs to change, since `lib/elevenlabs.ts` reads these names via `process.env`.

Also update the same values in Vercel's project env vars if the deployed app (`https://kuno-two.vercel.app`, or wherever it's redeployed) needs to keep working — local `.env.local` alone doesn't affect the live deployment.

---

## 2. Recreate the Kuno agent

1. Dashboard → **Agents** → **Create new agent**. Name it **Kuno**.
2. **Voice:** pick a stock voice for a fast recreate, or redo Voice Design if we want the custom voice again (never actually confirmed either way on the original build — see `docs/todo-2026-07-26.md` #4 — so don't worry if it's not identical).
3. Leave the underlying LLM as whatever the account defaults to (ours ended up on `gemini-2.5-flash` by default — see note in Section 8; this was never deliberately chosen for the Claude pitch, it's just what ElevenLabs runs internally for the live call, distinct from our own Claude usage pre-call).
4. Set **First message** to:
   ```
   {{opening}}
   ```
   Not a hardcoded greeting — the drafted opening line (from `draftCallBrief` in `lib/engine/act.ts`) is what should actually open the call. This was a real bug we hit and fixed (see Section 8) — skipping it means the whole drafted brief silently goes unused and Kuno answers like an inbound assistant instead of driving the call.
5. Set **System prompt** to the block in Section 4 below.
6. Under **Dynamic variables / overrides**, add default placeholder values for all five variables referenced in the prompt (`opening`, `request`, `patient_context`, `urgency_wording`, `boundaries`) — this keeps the browser test widget usable even when it sends no variables (it otherwise errors on unresolved placeholders).
7. Save. Copy the **Agent ID** into `ELEVENLABS_AGENT_ID`.

### Checkpoint
Open the agent's test/chat widget in the dashboard and say hello — it should respond in character (see Section 4's persona), not as a generic assistant.

---

## 3. Import the Twilio number and assign it

1. Dashboard → **Phone Numbers** → **Import number** (not "Buy a number" — we already own the number in Twilio).
2. Enter the phone number, the Twilio **Account SID**, and the Twilio **Auth Token**.
3. Open the number's settings and **assign it to the Kuno agent**. This replaces Twilio's default webhook with the ElevenLabs agent — skip it and calls do whatever Twilio's default demo does, not Kuno.
4. Copy the number's **Phone Number ID** (on the number's detail page, distinct from the raw phone number) into `ELEVENLABS_PHONE_NUMBER_ID`.

### Checkpoint
Phone Numbers page shows the number as assigned/linked to Kuno, not "unassigned." If Twilio auth fails on import, double-check Auth Token vs. API Key/Secret — see the table note above.

**Also check the Twilio account tier.** We lost a long stretch of build time to a "call connects but ElevenLabs never joins" bug that turned out to be the Twilio account being on the trial tier — its forced disclaimer message ate the window ElevenLabs uses to detect a human answered. Upgrading to a full Twilio account fixed it immediately. If this is a fresh/different Twilio account, confirm its tier before assuming a broken call is a code problem.

---

## 4. The persona system prompt (paste verbatim into the agent's System Prompt field)

This is the actual boundary-and-mission prompt we converged on after finding, live, that the agent's system prompt had silently stayed at ElevenLabs' own default (`"You are a helpful assistant."`) even after we thought we'd set it — always verify by fetching the live config (`GET /v1/convai/agents/{agent_id}`), don't assume the dashboard save stuck.

```
You are Kuno, an assistant calling on behalf of a patient. This is an OUTBOUND call that YOU initiated — never ask "how can I help you today?" or wait for the other side to lead. You drive the call to complete your mission, then confirm the outcome and end politely.

Your mission for this specific call:
Request: {{request}}
Patient context: {{patient_context}}
Urgency: {{urgency_wording}}

Introduce yourself, state who you're calling on behalf of, and state your request clearly and directly. Relay the urgency wording verbatim if one is given — never upgrade or invent your own urgency assessment. Be polite, brief, and human-paced. You can repeat information when asked.

{{boundaries}}

Before ending the call, confirm the outcome back to the other side in plain terms (e.g. "So that's the repeat authorisation for propranolol going to her pharmacy — thank you") so there's a clear, checkable record of what was agreed.
```

`{{boundaries}}` is itself drafted per-call by `draftCallBrief` (`lib/engine/act.ts`) and always instructs the agent to deflect clinical questions with something like *"I can't speak to that — that's between the patient and their clinician."* — it isn't a fixed string in the agent config, it arrives as a dynamic variable like the others.

**Known drafting bug to watch for when re-verifying on the new account:** the caller's name occasionally gets drafted as "Juno" (the ecosystem name) instead of "Kuno," because the drafting prompt in `act.ts` didn't originally state the caller's name explicitly. It's fixed in the current `draftCallBrief` prompt (states "the caller's name is Kuno — never 'Juno'" explicitly) — just re-run a real test call after switchover and check the transcript, don't assume it silently carries over correctly.

---

## 5. `check_pacing_window` tool (ElevenLabs track differentiator — optional but worth recreating)

Lets the agent answer "could we do it Thursday instead?" mid-call using live pacing data from our own `/api/pacing-window` route, instead of guessing.

**Requires a real public URL** — `localhost` is unreachable from ElevenLabs' servers. Use the deployed Vercel URL, or an `ngrok` tunnel for local testing.

1. Create the tool:
```bash
curl -X POST "https://api.elevenlabs.io/v1/convai/tools" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" -H "Content-Type: application/json" \
  -d '{
    "tool_config": {
      "type": "webhook",
      "name": "check_pacing_window",
      "description": "Check whether a given date is a protected/fragile day in the patient pacing schedule before confirming a booking.",
      "api_schema": {
        "url": "https://YOUR-DEPLOYED-URL/api/pacing-window",
        "method": "GET",
        "query_params_schema": {
          "properties": {
            "patientId": {"type": "string", "description": "Patient ID"},
            "date": {"type": "string", "description": "Date in YYYY-MM-DD format"}
          },
          "required": ["patientId", "date"]
        }
      }
    }
  }'
```
Response echoes back a full tool object with `id: "tool_..."`.

2. Attach it to the agent:
```bash
curl -X PATCH "https://api.elevenlabs.io/v1/convai/agents/$ELEVENLABS_AGENT_ID" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" -H "Content-Type: application/json" \
  -d '{"conversation_config": {"agent": {"prompt": {"tool_ids": ["tool_..."]}}}}'
```

### Checkpoint
On a test call, ask something like "could we do this Thursday instead?" and confirm the tool call shows up in ElevenLabs' call logs and the answer reflects real pacing data, not a guess.

---

## 6. Post-call webhook (optional — speeds up transcript delivery, polling works without it)

The app works fine without this — `lib/elevenlabs.ts`'s `waitForCompletion` polls `getConversation` every 4s as the default/fallback path. The webhook is a latency optimization, not a requirement, so skip this section if we're mid-hackathon and just need the account switch done fast.

1. Create the webhook (nested body shape — a flat `{name, url, events}` body 422s):
```bash
curl -X POST "https://api.elevenlabs.io/v1/workspace/webhooks" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" -H "Content-Type: application/json" \
  -d '{"settings": {"name": "kuno-post-call", "webhook_url": "https://YOUR-DEPLOYED-URL/api/elevenlabs/webhook", "auth_type": "hmac"}}'
```
Returns `webhook_id` and a real `webhook_secret` (`wsec_...`) — **copy it immediately, it's not shown again.** That value is `ELEVENLABS_WEBHOOK_SECRET`.

2. This does **not** auto-attach to the agent — link it explicitly:
```bash
curl -X PATCH "https://api.elevenlabs.io/v1/convai/settings" \
  -H "xi-api-key: $ELEVENLABS_API_KEY" -H "Content-Type: application/json" \
  -d '{"webhooks": {"post_call_webhook_id": "<webhook_id>"}}'
```

3. Set `ELEVENLABS_WEBHOOK_SECRET` in both `.env.local` and Vercel's env vars.

Our webhook route (`app/api/elevenlabs/webhook/route.ts`) verifies the `ElevenLabs-Signature: t=<timestamp>,v0=<hex>` header (HMAC-SHA256 over `${timestamp}.${rawBody}`, timing-safe compare, accepts any matching `v0=` value) — no code changes needed for a new account, just the new secret.

---

## 7. End-to-end checkpoint after switching accounts

Run a real test call and confirm, in order:
1. Phone rings, Kuno's drafted opening plays (not "Hi I am Kuno" or "how can I help you today?").
2. It states the actual request/urgency from the brief.
3. Asked something clinical, it deflects per the boundaries line.
4. It confirms the outcome before ending.
5. The transcript lands in the `actions` table (via webhook or polling) with `status: "completed"` and a real Haiku-written summary.

If it doesn't reach `status: "done"` with a populated transcript, check the Twilio account tier (Section 3) before assuming a code problem — that exact symptom (call connects, ElevenLabs shows `status: "initiated"` forever) is what a trial-tier Twilio account looks like.

---

## 8. Background — why the config looks like this (context, not steps)

- The agent's LLM (`gemini-2.5-flash` account default, since changed — see Section 9) is separate from our own Claude usage. Claude only does **pre-call** reasoning — check-in conversation (`claude-sonnet-5`), missed-dose detection (`claude-haiku-4-5`), call-brief drafting (`claude-sonnet-5`), and post-call summarization (`claude-haiku-4-5`). The ElevenLabs agent's own conversational layer handles the live call using whichever model the agent is configured with — that's a deliberate design split, not a gap, but worth stating plainly if a friend's account asks "why isn't this all Claude?"
- The `first_message`/prompt dynamic-variable wiring (Section 2 step 4, Section 4) exists because of a real bug: the brief Claude drafts (`opening`, `request`, `patient_context`, `urgency_wording`, `boundaries`) is sent via `conversation_initiation_client_data.dynamic_variables` on every outbound call (see `runAction` in `lib/engine/act.ts`), but until the agent prompt explicitly referenced those variables, the entire drafted brief was silently unused.
- Full narrative of every bug found while building this (useful if the new account behaves differently) is in [`docs/ai.md`](ai.md), Steps 2–5 (initial setup) and Steps 16–17 (tool + webhook). [`docs/tasks-ai-voice.md`](tasks-ai-voice.md) has the original task breakdown and fixed decisions.

---

## 9. LLM tuning for the live call

The agent's LLM tab (Dashboard → Agents → Kuno → **LLM**) controls the model that runs the actual live conversation — separate from our own Claude usage described in Section 8. Current settings on our account, verified via `GET /v1/convai/agents/{agent_id}`:

| Setting | Value | Why |
|---|---|---|
| **LLM** | `claude-haiku-4-5` | Switched from the account default (`gemini-2.5-flash`). Fast enough for live phone turn-taking, and sharper than Flash at sticking to the boundary/urgency rules in the system prompt. |
| **Temperature** | `0.2` | Low, not `0.0` — the call has hard constraints (relay urgency verbatim, confirm the outcome precisely) so it needs to stay disciplined, but `0.0` reads as stilted/repetitive across calls. |
| **Backup LLM** | Default | Left as-is. If Claude Haiku has an outage mid-call, this falls back rather than dropping the call silently. |
| **Limit token usage** | `-1` (unlimited) | Left as-is — not capped. |
| **Store reasoning summary** | Off | Left as-is — adds latency for no benefit on this model/use case. |
| **Soft timeout** | Disabled | Left as-is — no filler phrase is played if the LLM or a tool call (e.g. `check_pacing_window`) is slow to respond. |

**Same "dashboard save doesn't always stick" gotcha as Section 4** — when re-verifying on a new account, don't trust the UI after clicking through the LLM tab; re-fetch `GET /v1/convai/agents/{agent_id}` and check `conversation_config.agent.prompt.llm` / `.temperature` actually changed. We hit this live: the first check after saving in the dashboard still showed the old `gemini-2.5-flash` / `temperature: 0.0` values, and only a second fetch (after clicking Save again) showed the update.
