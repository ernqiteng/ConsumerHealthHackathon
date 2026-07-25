export type Patient = { id: string; name: string; conditions: string[] };

export type SymptomLog = {
  id: string;
  patient_id: string;
  timestamp: string;
  symptom: string;
  severity: number;
  notes: string | null;
};

export type MedicationLog = {
  id: string;
  patient_id: string;
  medication: string;
  scheduled_time: string;
  taken: boolean;
  timestamp: string;
};

export type Flare = {
  id: string;
  patient_id: string;
  detected_pattern: string;
  urgency_signal: "routine" | "soon" | "urgent"; // Juno's judgment, never Kuno's
  date_range: string;
  summary: string;
};

export type PacingDay = {
  id: string;
  patient_id: string;
  date: string; // YYYY-MM-DD
  protected: boolean;
  reason: string | null;
};

export type Provider = {
  id: string;
  name: string;
  type: "gp_practice" | "clinic";
  phone_number: string;
};

export type Barrier = "routine" | "access" | "side_effect" | "reluctance" | "emotional_safety";

export type ActionType = "prescription_chase" | "appointment_booking" | "pharmacist_escalation" | "juno_handoff";
export type ActionStatus = "proposed" | "scheduled" | "calling" | "completed" | "handed_back" | "failed";

export type Action = {
  id: string;
  patient_id: string;
  type: ActionType;
  status: ActionStatus;
  scheduled_for: string | null; // date chosen AFTER pacing check
  rescheduled_from: string | null; // original date if pacing moved it (demo moment!)
  call_brief: string | null; // Claude-drafted brief given to the voice agent
  conversation_id: string | null; // ElevenLabs conversation id for transcript fetch (fix.md #2)
  confirmation_transcript: string | null;
  summary: string | null; // plain-language "what happened"
  created_at: string;
};

export type NoticeResult = {
  triggered: boolean;
  kind: "missed_doses" | "flare";
  medication?: string;
  missed_count?: number;
  window_days?: number;
  flare_id?: string;
  summary: string;
};
