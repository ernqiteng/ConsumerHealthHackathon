-- Receptionists verify identity by name + DOB on real calls (see calls.md) —
-- the call brief needs it so the voice agent can answer the check.
alter table patients add column if not exists date_of_birth date;
