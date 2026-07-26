-- Kuno demo seed — Amara Chen (lupus, hydroxychloroquine) — matches calls.md
-- Run after migrations (0001..0004). RLS doesn't block this because the SQL
-- Editor / service role bypasses it.
--
-- Everything is relative to now()/current_date on purpose — never hardcode
-- dates, so this can be rerun cleanly before every rehearsal.
--
-- Story facts this seed must guarantee (calls.md):
--   * Patient: Amara Chen, DOB 14 March 1994, lupus.
--   * Medication: hydroxychloroquine, long-term repeat — recent missed evening
--     doses (the online reorder is blocked pending a medication review).
--   * The NEXT WEDNESDAY is a protected rest day (managing a flare) and the
--     Thursday after it is open — the receptionist offers Wednesday on the
--     call, Kuno declines it and takes Thursday.
--
-- Symptom severities are deliberately moderate (3-6): the check-in prompt
-- hands off to Juno only on what the patient SAYS, but there's no reason to
-- seed alarming data that fights that boundary (see ai.md Step 8a).

do $$
declare
  v_patient_id uuid;
begin

  -- 1. Patient
  insert into patients (name, conditions, date_of_birth)
  values ('Amara Chen', array['lupus'], date '1994-03-14')
  returning id into v_patient_id;

  -- 2. Symptom logs — ~3 weeks, a gentle flare building in the last 10 days
  -- (matches the flare row below and "she's managing a flare" on the call).
  insert into symptom_logs (patient_id, timestamp, symptom, severity, notes) values
    (v_patient_id, now() - interval '21 days', 'joint pain', 3, 'Stiff fingers in the morning, eased after a warm shower.'),
    (v_patient_id, now() - interval '19 days', 'fatigue', 3, 'Needed a rest after the weekly shop, otherwise an okay day.'),
    (v_patient_id, now() - interval '17 days', 'brain fog', 3, 'Lost track of a recipe halfway through, had to reread it twice.'),
    (v_patient_id, now() - interval '15 days', 'joint pain', 4, 'Wrists achy while typing, took breaks every half hour.'),
    (v_patient_id, now() - interval '13 days', 'mouth ulcers', 3, 'Two small ulcers, annoying at mealtimes.'),
    (v_patient_id, now() - interval '11 days', 'fatigue', 4, 'Afternoon nap needed after a video call marathon.'),
    (v_patient_id, now() - interval '10 days', 'joint pain', 4, 'Knees sore on the stairs, moved meetings to ground floor.'),
    (v_patient_id, now() - interval '8 days', 'malar rash', 4, 'Cheeks flushed and warm after 20 minutes in the garden.'),
    (v_patient_id, now() - interval '7 days', 'fatigue', 5, 'Cancelled evening plans, energy gone by 6pm.'),
    (v_patient_id, now() - interval '6 days', 'joint pain', 5, 'Fingers swollen enough that rings would not fit.'),
    (v_patient_id, now() - interval '5 days', 'brain fog', 4, 'Reread the same email three times before it stuck.'),
    (v_patient_id, now() - interval '4 days', 'fatigue', 5, 'Slow morning, needed two hours to get going.'),
    (v_patient_id, now() - interval '3 days', 'joint pain', 5, 'Elbows and knees both aching, paced the day carefully.'),
    (v_patient_id, now() - interval '2 days', 'malar rash', 5, 'Rash more noticeable, wore a hat for the school run.'),
    (v_patient_id, now() - interval '1 days', 'fatigue', 6, 'Wiped out by mid-afternoon, rested rather than pushed.'),
    (v_patient_id, now(), 'joint pain', 6, 'Morning stiffness lasted past lunch, taking it gently.');

  -- 3. Medication logs
  -- Hydroxychloroquine, 2x/day x 21 days. All taken=true EXCEPT 3 of the
  -- last 5 evening doses -> taken=false (the online reorder was blocked by a
  -- medication-review flag, so she ran short in the evenings). Offsets 1, 2, 4
  -- deliberately — never offset 0: today's evening dose may still be in the
  -- future relative to now(), and the cron filters scheduled_time < now().
  insert into medication_logs (patient_id, medication, scheduled_time, taken, timestamp)
  select
    v_patient_id, 'hydroxychloroquine',
    (current_date - g.day)::timestamptz + time '08:00',
    true,
    (current_date - g.day)::timestamptz + time '08:00'
  from generate_series(0, 20) as g(day)
  union all
  select
    v_patient_id, 'hydroxychloroquine',
    (current_date - g.day)::timestamptz + time '20:00',
    case when g.day in (1, 2, 4) then false else true end,
    (current_date - g.day)::timestamptz + time '20:00'
  from generate_series(0, 20) as g(day);

  -- Vitamin D, 1x/day x 21 days, fully adherent — the control that proves
  -- the missed-dose detection is reading real data, not hardcoded.
  insert into medication_logs (patient_id, medication, scheduled_time, taken, timestamp)
  select
    v_patient_id, 'vitamin D',
    (current_date - g.day)::timestamptz + time '08:00',
    true,
    (current_date - g.day)::timestamptz + time '08:00'
  from generate_series(0, 20) as g(day);

  -- 4. Flare — one row, matches the symptom trend seeded above
  insert into flares (patient_id, detected_pattern, urgency_signal, date_range, summary)
  values (
    v_patient_id,
    'Joint pain, rash, and fatigue severity trending up over 10 days',
    'soon',
    to_char(current_date - interval '10 days', 'DD Mon') || ' - ' || to_char(current_date, 'DD Mon YYYY'),
    'Over the past 10 days, Amara''s joint pain, malar rash, and fatigue have all trended upward in both ' ||
    'frequency and severity - a pattern consistent with an emerging lupus flare rather than a one-off bad day. ' ||
    'Recommend proactive pacing adjustments and keeping rest days protected while it settles.'
  );

  -- 5. Pacing schedule — 8 days from today so the NEXT Wednesday is always
  -- inside the window even if today is Wednesday. Only that next Wednesday
  -- is protected (dow 3 = Wednesday), matching the call script: the
  -- receptionist offers Wednesday, Kuno declines it (protected, flare) and
  -- takes Thursday, which this seed guarantees is open.
  insert into pacing_schedule (patient_id, date, protected, reason)
  select
    v_patient_id,
    current_date + g.day,
    (extract(dow from current_date + g.day) = 3 and g.day > 0),
    case
      when (extract(dow from current_date + g.day) = 3 and g.day > 0)
        then 'Managing a lupus flare - protected rest day'
      else null
    end
  from generate_series(0, 7) as g(day);

  -- 6. Providers — both numbers point at the same verified demo receiving number.
  insert into providers (name, type, phone_number) values
    ('Riverside GP Practice', 'gp_practice', '+447887806001'),
    ('City Cardiology Clinic', 'clinic', '+447887806001');

end $$;
