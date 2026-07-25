-- Documents a column that was already added directly to the live DB via a
-- raw ALTER TABLE (before this migration existed), so a fresh `db push`
-- from scratch produces the same schema. `if not exists` makes it safe to
-- run against the live project too, where the column is already present.
-- Used by B's engine to fetch the ElevenLabs transcript for a call.
alter table actions add column if not exists conversation_id text;
