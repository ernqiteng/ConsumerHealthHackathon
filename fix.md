# Fixes to apply during integration

These are corrections found during an accuracy review of `implementation.md`, `tasks-backend-data.md`, and `tasks-ai-voice.md`. The three files currently in the repo are **unchanged from what was originally shared** — apply these fixes when you get to the relevant step, rather than re-reading the whole plan.

---

## Fix 1 — `create-next-app` flag is wrong

**File:** `implementation.md`, Phase 0.2 (repo scaffold)

**Current (broken) command:**
```bash
npx create-next-app@latest kuno --typescript --tailwind --eslint --app --src-dir=false
```

**Problem:** `--src-dir=false` is not a valid flag for `create-next-app`. Worse than erroring, it fails silently — the CLI just ignores the malformed value and creates a `src/` directory anyway, which is the opposite of what the plan wants (every path in `implementation.md` assumes `app/`, `lib/`, `scripts/` sit at the repo root, not under `src/`). Confirmed by actually running it in a scratch directory during the AI-engine build.

**Fix — checked against `create-next-app`'s own `--help` output:** `--src-dir` is a plain boolean flag with **no default** (only `--typescript`, `--tailwind`, and `--eslint` are marked "(default)" in the help text — `--src-dir` isn't). So the fix is simpler than a `--no-src-dir` negation: **just omit the flag entirely** and it won't create `src/`.

```bash
npx create-next-app@latest kuno --typescript --tailwind --eslint --app --import-alias "@/*"
```

---

## Fix 2 — `actions` table needs a `conversation_id` column ✅ APPLIED

**Status: done.** The column was missing from the live Supabase schema (confirmed via a real `INSERT` error — `"Could not find the 'conversation_id' column of 'actions' in the schema cache"` — while building/testing `lib/engine/act.ts` and the post-call webhook), and has now been added via `alter table actions add column conversation_id text;`. `lib/engine/act.ts`'s `runAction` already writes to it; the webhook route (`app/api/elevenlabs/webhook/route.ts`) reads by it. Leaving the rest of this entry as-is for reference on *why* it's needed.

**Files:** `implementation.md` (`Action` type in `lib/types.ts`), `tasks-backend-data.md` (A2 schema), `tasks-ai-voice.md` (B5 step 4)

**Problem:** B5 in `tasks-ai-voice.md` says to store the ElevenLabs `conversationId` on the `actions` row but leaves it unresolved ("add a column or stash in `call_brief` JSON — agree with A before Gate A"). That's a mid-build blocker — B and A would have to sync on this instead of just building. Resolve it now instead of at hour 8.

**Fix — add a real column.**

In `implementation.md`, update the `Action` type:
```ts
export type Action = {
  id: string; patient_id: string; type: ActionType; status: ActionStatus;
  scheduled_for: string | null;
  rescheduled_from: string | null;
  call_brief: string | null;
  conversation_id: string | null;        // ← add this: ElevenLabs conversation id, used to fetch the transcript
  confirmation_transcript: string | null;
  summary: string | null;
  created_at: string;
};
```

In `tasks-backend-data.md`, A2 schema, add the column to the `actions` table:
```sql
create table actions (
  ...
  call_brief text,
  conversation_id text,           -- ← add this
  confirmation_transcript text,
  ...
);
```

In `tasks-ai-voice.md`, B5 step 4, replace:
> "store `conversationId` on the row (add a column or stash in `call_brief` JSON — agree with A before Gate A)"

with:
> "store the returned conversation id in the `actions.conversation_id` column"

---

## Fix 3 — Prompt caching syntax depends on which client you use

**File:** `tasks-ai-voice.md`, B4 (`engine/checkin.ts` + `/api/checkin`)

**Problem:** The plan tells B to mark the patient-history block with `cache_control: {type: "ephemeral"}` for prompt caching, but B4 also says the check-in route streams through the **Vercel AI SDK** (`ai` + `@ai-sdk/anthropic`), not the raw `@anthropic-ai/sdk`. The `cache_control` syntax shown is the raw-SDK shape — it will not work as written if you're calling `streamText()` from the AI SDK.

**Fix — use whichever of these matches what you actually call:**

- If the check-in route calls the **official Anthropic SDK directly** (`client.messages.create` / `client.messages.stream`):
  ```ts
  system: [
    { type: "text", text: historyBlock, cache_control: { type: "ephemeral" } }
  ]
  ```
  This is what the plan currently shows and is correct for this path.

- If the check-in route uses the **Vercel AI SDK's `streamText()`** (as B4 specifies for the streaming chat), cache control goes through provider options on the message instead, e.g.:
  ```ts
  {
    role: "system",
    content: historyBlock,
    providerOptions: { anthropic: { cacheControl: { type: "ephemeral" } } }
  }
  ```
  **Check the exact shape against the `@ai-sdk/anthropic` docs for whatever major version `npm i ai` installs** — this changed between AI SDK v4 and v5, and getting it wrong means caching silently does nothing (no error, just `cache_read_input_tokens` staying at 0).

**Either way:** keep the history block byte-identical across turns of the same conversation (don't re-render it with `new Date()` or anything else that changes per request — any byte change in the cached prefix invalidates the whole cache). The block needs to be ≥1024 tokens to cache on Sonnet — the 3-week seed history easily clears that. Verify it's actually caching by checking `usage.cache_read_input_tokens > 0` on the second turn of a conversation, not the first (the first turn always writes the cache, never reads it).

---

## Summary for whoever integrates

| # | File(s) | What to check for |
|---|---|---|
| 1 | `implementation.md` Phase 0.2 | Scaffold command uses `--no-src-dir`, not `--src-dir=false` |
| 2 | `implementation.md`, `tasks-backend-data.md`, `tasks-ai-voice.md` | `actions` table (and `Action` type) has a `conversation_id` column; B5 stores the ElevenLabs conversation id there directly, no ambiguity |
| 3 | `tasks-ai-voice.md` B4 | Prompt-cache syntax matches whichever client (`@anthropic-ai/sdk` vs Vercel AI SDK) the check-in route actually ends up using |
