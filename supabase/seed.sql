-- Kuno demo seed — Maya Chen (POTS, chronic fatigue)
-- Run after 0001_schema.sql (and 0002_rls.sql, if applied — RLS doesn't block
-- this because the SQL Editor / service role bypasses it).
--
-- IMPORTANT: replace the placeholder 'DEMO_RECEIVING_NUMBER' below (search for it)
-- with your actual verified UK number in E.164 format (+44...) before running.
-- Both provider phone numbers must point at that same number for the demo.
--
-- Everything is relative to now()/current_date on purpose — never hardcode
-- dates, so this can be rerun cleanly before every rehearsal (A4).

do $$
declare
  v_patient_id uuid;
begin

  -- 1. Patient
  insert into patients (name, conditions)
  values ('Maya Chen', array['POTS', 'chronic fatigue'])
  returning id into v_patient_id;

  -- 2. Symptom logs — ~20 rows over 3 weeks, severity trending up over the
  -- last 10 days (this trend is what the flare row below describes).
  insert into symptom_logs (patient_id, timestamp, symptom, severity, notes) values
    (v_patient_id, now() - interval '21 days', 'fatigue', 4, 'Long day at work, needed extra rest before dinner.'),
    (v_patient_id, now() - interval '19 days', 'brain fog', 3, 'Struggled to focus during a video call, had to ask a colleague to repeat things.'),
    (v_patient_id, now() - interval '17 days', 'orthostatic intolerance', 4, 'Mild dizziness getting up from the sofa, passed after a minute.'),
    (v_patient_id, now() - interval '15 days', 'palpitations', 3, 'Noticed a flutter in chest while climbing stairs, resolved quickly.'),
    (v_patient_id, now() - interval '13 days', 'fatigue', 5, 'Napped for 2 hours after a short walk, felt drained the rest of the day.'),
    (v_patient_id, now() - interval '12 days', 'tachycardia', 4, 'HR 105 while cooking dinner standing at the stove.'),
    (v_patient_id, now() - interval '10 days', 'orthostatic intolerance', 5, 'Lightheaded standing at the sink washing dishes.'),
    (v_patient_id, now() - interval '9 days' - interval '3 hours', 'tachycardia', 6, 'HR spiked to 112 getting out of bed.'),
    (v_patient_id, now() - interval '9 days', 'brain fog', 5, 'Couldn''t find the right words during a phone call with mum.'),
    (v_patient_id, now() - interval '8 days', 'fatigue', 6, 'Cancelled plans with a friend, too wiped out to leave the house.'),
    (v_patient_id, now() - interval '7 days' - interval '5 hours', 'orthostatic intolerance', 6, 'Stood up too fast making tea, HR spiked, sat on kitchen floor 10 min.'),
    (v_patient_id, now() - interval '7 days', 'presyncope', 6, 'Vision greyed out briefly after standing in the shower.'),
    (v_patient_id, now() - interval '6 days', 'tachycardia', 7, 'HR 118 sitting during a work call, resolved after lying down.'),
    (v_patient_id, now() - interval '5 days' - interval '4 hours', 'palpitations', 6, 'Heart pounding after climbing one flight of stairs.'),
    (v_patient_id, now() - interval '5 days', 'fatigue', 7, 'Whole day felt like wading through fog, stayed in bed until noon.'),
    (v_patient_id, now() - interval '4 days', 'orthostatic intolerance', 7, 'Nearly fainted getting out of the car, had to sit back down immediately.'),
    (v_patient_id, now() - interval '3 days' - interval '6 hours', 'tachycardia', 8, 'HR 124 standing in the kitchen, had to grab the counter.'),
    (v_patient_id, now() - interval '3 days', 'brain fog', 6, 'Missed a work deadline reminder, couldn''t hold the thought in mind.'),
    (v_patient_id, now() - interval '2 days', 'presyncope', 8, 'Grey-out and ringing ears standing at the bus stop, sat on the curb.'),
    (v_patient_id, now() - interval '1 days' - interval '2 hours', 'fatigue', 7, 'Needed help carrying groceries in, legs felt like lead.'),
    (v_patient_id, now() - interval '1 days', 'orthostatic intolerance', 8, 'Sudden dizziness reaching for a mug from a high shelf, held onto the counter.'),
    (v_patient_id, now(), 'tachycardia', 9, 'HR 130 standing to answer the door, had to sit down immediately.');

  -- 3. Medication logs
  -- Propranolol 20mg, 2x/day x 21 days. All taken=true EXCEPT 3 of the last
  -- 5 evening doses -> taken=false. Deliberately NOT using offset 0 (today):
  -- today's evening dose is scheduled for 20:00, which may still be in the
  -- future relative to now() depending what time of day this gets seeded —
  -- A7/Gate A's query filters on scheduled_time < now(), so a "missed" dose
  -- that hasn't technically happened yet would silently drop the count.
  -- Offsets 1, 2, 4 are always unambiguously in the past.
  -- This exact count is what A7's cron query is designed to detect.
  insert into medication_logs (patient_id, medication, scheduled_time, taken, timestamp)
  select
    v_patient_id, 'propranolol',
    (current_date - g.day)::timestamptz + time '08:00',
    true,
    (current_date - g.day)::timestamptz + time '08:00'
  from generate_series(0, 20) as g(day)
  union all
  select
    v_patient_id, 'propranolol',
    (current_date - g.day)::timestamptz + time '20:00',
    case when g.day in (1, 2, 4) then false else true end,
    (current_date - g.day)::timestamptz + time '20:00'
  from generate_series(0, 20) as g(day);

  -- Midodrine, 2x/day x 21 days, fully adherent — the control that proves
  -- the missed-dose detection is reading real data, not hardcoded.
  insert into medication_logs (patient_id, medication, scheduled_time, taken, timestamp)
  select
    v_patient_id, 'midodrine',
    (current_date - g.day)::timestamptz + time '08:00',
    true,
    (current_date - g.day)::timestamptz + time '08:00'
  from generate_series(0, 20) as g(day)
  union all
  select
    v_patient_id, 'midodrine',
    (current_date - g.day)::timestamptz + time '14:00',
    true,
    (current_date - g.day)::timestamptz + time '14:00'
  from generate_series(0, 20) as g(day);

  -- 4. Flare — one row, matches the symptom trend seeded above
  insert into flares (patient_id, detected_pattern, urgency_signal, date_range, summary)
  values (
    v_patient_id,
    'Resting HR +12bpm and orthostatic symptom severity trending up over 10 days',
    'soon',
    to_char(current_date - interval '10 days', 'DD Mon') || ' - ' || to_char(current_date, 'DD Mon YYYY'),
    'Over the past 10 days, Maya''s resting heart rate has climbed roughly 12bpm above her usual baseline, ' ||
    'alongside a steady rise in orthostatic symptom severity on standing (dizziness, presyncope, and tachycardia ' ||
    'episodes increasing in both frequency and intensity). This pattern is consistent with an emerging POTS flare ' ||
    'rather than a one-off event. Recommend proactive pacing adjustments and a clinical check-in within the week.'
  );

  -- 5. Pacing schedule — 7 days from today. Day+1 and day+3 protected,
  -- day+2 deliberately left open so a chased action has somewhere to land.
  insert into pacing_schedule (patient_id, date, protected, reason)
  select
    v_patient_id,
    current_date + g.day,
    g.day in (1, 3),
    case
      when g.day = 1 then 'Post-flare recovery - Juno pacing'
      when g.day = 3 then 'Low HRV - Garmin sync'
      else null
    end
  from generate_series(0, 6) as g(day);

  -- 6. Providers — both numbers point at the same verified demo receiving number.
  insert into providers (name, type, phone_number) values
    ('Riverside GP Practice', 'gp_practice', '+447887806001'),
    ('City Cardiology Clinic', 'clinic', '+447887806001');

end $$;
