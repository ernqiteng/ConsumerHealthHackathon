-- Realtime on the actions table — the dashboard subscribes to
-- postgres_changes on actions so the trail and attention card update live.
--
-- NOTE: the live project already has this (verified 2026-07-25 via
-- pg_publication_tables — presumably enabled through the dashboard toggle
-- per tasks-backend-data.md A6). This migration exists so a fresh project
-- reproduces that state from SQL alone. Running it against a project where
-- actions is already in the publication errors harmlessly
-- ("relation is already member of publication") — skip it in that case.

alter publication supabase_realtime add table actions;
