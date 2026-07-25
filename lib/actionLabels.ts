import { CalendarCheck, HeartHandshake, Phone, PhoneCall, type LucideIcon } from "lucide-react";
import type { ActionType, ActionStatus } from "./types";

export const actionTypeLabel: Record<ActionType, string> = {
  prescription_chase: "Prescription call",
  appointment_booking: "Appointment booking",
  pharmacist_escalation: "Pharmacist escalation",
  juno_handoff: "Handed back to Juno",
};

export const actionTypeIcon: Record<ActionType, LucideIcon> = {
  prescription_chase: Phone,
  appointment_booking: CalendarCheck,
  pharmacist_escalation: PhoneCall,
  juno_handoff: HeartHandshake,
};

export const actionStatusLabel: Record<ActionStatus, string> = {
  proposed: "Proposed",
  scheduled: "Scheduled",
  calling: "Calling",
  completed: "Completed",
  handed_back: "Handed back",
  failed: "Failed",
};
