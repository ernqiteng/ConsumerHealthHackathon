import type {
  Patient, SymptomLog, MedicationLog, Flare, PacingDay, Provider, Action,
} from "./types";

// Fixed fake UUIDs (v4 shape, not random) so relationships stay stable across reloads.
const PATIENT_ID = "00000000-0000-4000-8000-000000000001";
const PROVIDER_GP_ID = "00000000-0000-4000-8000-000000000010";
const PROVIDER_CLINIC_ID = "00000000-0000-4000-8000-000000000011";

// All relative to "now" so the mock data never looks stale, same spirit as the real seed script.
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
const dayOffset = (n: number) => dateOnly(new Date(Date.now() + n * 86_400_000));

export const mockPatient: Patient = {
  id: PATIENT_ID,
  name: "Maya Chen",
  conditions: ["POTS", "chronic fatigue"],
};

export const mockSymptomLogs: SymptomLog[] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    patient_id: PATIENT_ID,
    timestamp: daysAgo(1),
    symptom: "orthostatic intolerance",
    severity: 7,
    notes: "Stood up too fast making tea, HR spiked, sat on kitchen floor 10 min.",
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    patient_id: PATIENT_ID,
    timestamp: daysAgo(4),
    symptom: "fatigue",
    severity: 6,
    notes: "Crashed after grocery run, needed a 2hr rest before dinner.",
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    patient_id: PATIENT_ID,
    timestamp: daysAgo(8),
    symptom: "tachycardia",
    severity: 5,
    notes: "HR 118 sitting during a work call, resolved after lying down.",
  },
];

// Mirrors the real seed's trigger scenario: 3 of the last 5 evening propranolol doses missed.
export const mockMedicationLogs: MedicationLog[] = [
  { id: "00000000-0000-4000-8000-000000000201", patient_id: PATIENT_ID, medication: "propranolol", scheduled_time: daysAgo(5), taken: true, timestamp: daysAgo(5) },
  { id: "00000000-0000-4000-8000-000000000202", patient_id: PATIENT_ID, medication: "propranolol", scheduled_time: daysAgo(4), taken: false, timestamp: daysAgo(4) },
  { id: "00000000-0000-4000-8000-000000000203", patient_id: PATIENT_ID, medication: "propranolol", scheduled_time: daysAgo(3), taken: false, timestamp: daysAgo(3) },
  { id: "00000000-0000-4000-8000-000000000204", patient_id: PATIENT_ID, medication: "propranolol", scheduled_time: daysAgo(2), taken: true, timestamp: daysAgo(2) },
  { id: "00000000-0000-4000-8000-000000000205", patient_id: PATIENT_ID, medication: "propranolol", scheduled_time: daysAgo(1), taken: false, timestamp: daysAgo(1) },
];

export const mockFlares: Flare[] = [
  {
    id: "00000000-0000-4000-8000-000000000301",
    patient_id: PATIENT_ID,
    detected_pattern: "Resting HR +12bpm and orthostatic symptom severity trending up over 10 days",
    urgency_signal: "soon",
    date_range: `${daysAgo(10).slice(0, 10)} to ${daysAgo(0).slice(0, 10)}`,
    summary:
      "Over the past 10 days, Maya's resting heart rate has climbed roughly 12bpm above her baseline, " +
      "alongside a steady rise in orthostatic symptom severity on standing. This pattern is consistent with " +
      "an emerging POTS flare rather than a one-off event. Recommend proactive pacing adjustments and a " +
      "clinical check-in within the week.",
  },
];

// Day+1 and day+3 protected — forces the visible reschedule demo moment.
export const mockPacingSchedule: PacingDay[] = [0, 1, 2, 3, 4, 5, 6].map((n) => {
  if (n === 1) return { id: `00000000-0000-4000-8000-0000000004${n}0`, patient_id: PATIENT_ID, date: dayOffset(n), protected: true, reason: "Post-flare recovery — Juno pacing" };
  if (n === 3) return { id: `00000000-0000-4000-8000-0000000004${n}0`, patient_id: PATIENT_ID, date: dayOffset(n), protected: true, reason: "Low HRV — Garmin sync" };
  return { id: `00000000-0000-4000-8000-0000000004${n}0`, patient_id: PATIENT_ID, date: dayOffset(n), protected: false, reason: null };
});

export const mockProviders: Provider[] = [
  // Ofcom-reserved fictional UK numbers — safe placeholders, never real lines.
  { id: PROVIDER_GP_ID, name: "Riverside GP Practice", type: "gp_practice", phone_number: "+441632960001" },
  { id: PROVIDER_CLINIC_ID, name: "City Cardiology Clinic", type: "clinic", phone_number: "+441632960002" },
];

export const mockActions: Action[] = [
  {
    id: "00000000-0000-4000-8000-000000000501",
    patient_id: PATIENT_ID,
    type: "prescription_chase",
    status: "completed",
    scheduled_for: daysAgo(2).slice(0, 10),
    rescheduled_from: null,
    call_brief: "Confirm propranolol 20mg repeat prescription is authorised; patient has missed evening doses due to a stalled refill.",
    conversation_id: "conv_mock000000000000000000000501",
    confirmation_transcript:
      "Agent: Hi, I'm calling on behalf of Maya Chen regarding her propranolol prescription...\n" +
      "Receptionist: Let me check... yes, it was approved yesterday, ready for collection.\n" +
      "Agent: Great, thank you for confirming.",
    summary: "Prescription was already authorised; ready for collection at the pharmacy.",
    created_at: daysAgo(2),
  },
  {
    id: "00000000-0000-4000-8000-000000000502",
    patient_id: PATIENT_ID,
    type: "appointment_booking",
    status: "scheduled",
    scheduled_for: dayOffset(2),
    rescheduled_from: dayOffset(1),
    call_brief: "Book a cardiology follow-up for the flagged flare pattern; avoid the patient's protected pacing days.",
    conversation_id: null,
    confirmation_transcript: null,
    summary: null,
    created_at: daysAgo(0),
  },
];
