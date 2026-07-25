-- Wipes all demo data before a reseed. All 7 tables listed together so
-- Postgres handles the FK dependencies on patients(id) in one statement.
truncate table
  patients,
  symptom_logs,
  medication_logs,
  flares,
  pacing_schedule,
  providers,
  actions
cascade;
