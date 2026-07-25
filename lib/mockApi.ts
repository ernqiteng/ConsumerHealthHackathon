import type { Action } from "./types";
import { mockActions } from "./mocks";

const LIVE_ACTION_ID = "live-prescription-call";

export const initialActions: Action[] = mockActions;

export function schedulePrescriptionCall(): Action {
  const now = new Date().toISOString();
  return {
    id: LIVE_ACTION_ID,
    patient_id: mockActions[0].patient_id,
    type: "prescription_chase",
    status: "calling",
    scheduled_for: now.slice(0, 10),
    rescheduled_from: null,
    call_brief:
      "Confirm propranolol 20mg repeat prescription authorisation with Riverside GP Practice.",
    conversation_id: null,
    confirmation_transcript: null,
    summary: null,
    created_at: now,
  };
}

export function completePrescriptionCall(): Action {
  return {
    id: LIVE_ACTION_ID,
    patient_id: mockActions[0].patient_id,
    type: "prescription_chase",
    status: "completed",
    scheduled_for: new Date().toISOString().slice(0, 10),
    rescheduled_from: null,
    call_brief:
      "Confirm propranolol 20mg repeat prescription authorisation with Riverside GP Practice.",
    conversation_id: null,
    confirmation_transcript: [
      "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
      "Receptionist: I can see that request. I’ll send it to the prescribing team today.",
      "Kuno: Thank you. So the repeat authorisation will be processed today?",
      "Receptionist: Yes, that’s correct.",
      "Kuno: Thank you for confirming.",
    ].join("\n"),
    summary:
      "Kuno called Riverside GP Practice about propranolol 20mg. The practice confirmed it will be processed today.",
    created_at: new Date().toISOString(),
  };
}
