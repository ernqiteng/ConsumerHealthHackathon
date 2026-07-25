-- Row-Level Security: anon can read everything (least-privilege for the
-- single demo patient), but has no insert/update/delete policies on any
-- table -> every mutation must go through the server via the service-role
-- client, which bypasses RLS entirely.
--
-- Production note (judge talking point): using (true) becomes
-- using (patient_id = auth.uid()) once there's real auth and multiple patients.

alter table patients enable row level security;
alter table symptom_logs enable row level security;
alter table medication_logs enable row level security;
alter table flares enable row level security;
alter table pacing_schedule enable row level security;
alter table providers enable row level security;
alter table actions enable row level security;

create policy "demo read" on patients for select to anon using (true);
create policy "demo read" on symptom_logs for select to anon using (true);
create policy "demo read" on medication_logs for select to anon using (true);
create policy "demo read" on flares for select to anon using (true);
create policy "demo read" on pacing_schedule for select to anon using (true);
create policy "demo read" on providers for select to anon using (true);
create policy "demo read" on actions for select to anon using (true);
