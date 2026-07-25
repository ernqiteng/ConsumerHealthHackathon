export type DemoAction = {
  id: string;
  status: "Scheduled" | "Completed";
  title: string;
  summary: string;
  time: string;
  transcript: string[] | null;
};

export const initialActions: DemoAction[] = [
  {
    id: "completed-call",
    status: "Completed",
    title: "Repeat prescription authorisation requested",
    summary:
      "Kuno called Riverside GP Practice about propranolol 20mg. The practice confirmed it will be processed today.",
    time: "Today, 10:42",
    transcript: [
      "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
      "Receptionist: I can see that request. I’ll send it to the prescribing team today.",
      "Kuno: Thank you. So the repeat authorisation will be processed today?",
      "Receptionist: Yes, that’s correct.",
      "Kuno: Thank you for confirming.",
    ],
  },
];

export function schedulePrescriptionCall(): DemoAction {
  return {
    id: "scheduled-prescription-call",
    status: "Scheduled",
    title: "Prescription call moved to Monday",
    summary:
      "Kuno moved the call off Maya’s protected recovery day and scheduled it for Monday.",
    time: "Scheduled for Monday, 27 July",
    transcript: null,
  };
}

export function completePrescriptionCall(): DemoAction {
  return {
    id: "scheduled-prescription-call",
    status: "Completed",
    title: "Repeat prescription authorisation requested",
    summary:
      "Kuno called Riverside GP Practice about propranolol 20mg. The practice confirmed it will be processed today.",
    time: "Just now",
    transcript: [
      "Kuno: Hello, I’m Kuno, calling on Maya Chen’s behalf about her repeat prescription authorisation for propranolol 20mg.",
      "Receptionist: I can see that request. I’ll send it to the prescribing team today.",
      "Kuno: Thank you. So the repeat authorisation will be processed today?",
      "Receptionist: Yes, that’s correct.",
      "Kuno: Thank you for confirming.",
    ],
  };
}