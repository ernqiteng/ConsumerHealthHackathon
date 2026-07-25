create table patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  conditions text[] not null default '{}'
);

create table symptom_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  timestamp timestamptz not null,
  symptom text not null,
  severity int not null check (severity between 1 and 10),
  notes text
);

create table medication_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  medication text not null,
  scheduled_time timestamptz not null,
  taken boolean not null,
  timestamp timestamptz not null default now()
);

create table flares (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  detected_pattern text not null,
  urgency_signal text not null check (urgency_signal in ('routine','soon','urgent')),
  date_range text not null,
  summary text not null
);

create table pacing_schedule (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  date date not null,
  protected boolean not null default false,
  reason text
);

create table providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('gp_practice','clinic')),
  phone_number text not null
);

create table actions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id),
  type text not null check (type in ('prescription_chase','appointment_booking','pharmacist_escalation','juno_handoff')),
  status text not null default 'proposed'
    check (status in ('proposed','scheduled','calling','completed','handed_back','failed')),
  scheduled_for date,
  rescheduled_from date,
  call_brief text,
  conversation_id text, -- ElevenLabs conversation id, for transcript fetch + webhook lookup (fix.md #2)
  confirmation_transcript text,
  summary text,
  created_at timestamptz not null default now()
);