"use client";

import { useCallback, useState } from "react";
import AttentionCard from "@/components/AttentionCard";
import ConfirmationTrail from "@/components/ConfirmationTrail";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";
import {
  completePrescriptionCall,
  initialActions,
  schedulePrescriptionCall,
} from "@/lib/mockApi";

export default function Home() {
  const [actions, setActions] = useState(initialActions);

  const handleCallScheduled = useCallback(() => {
    setActions((currentActions) => [
      schedulePrescriptionCall(),
      ...currentActions,
    ]);
  }, []);

  const handleCallCompleted = useCallback(() => {
    setActions((currentActions) => [
      completePrescriptionCall(),
      ...currentActions.filter(
        (action) => action.id !== "scheduled-prescription-call"
      ),
    ]);
  }, []);

  return (
    <main className="min-h-screen bg-[#f7f5f0] px-5 py-8 text-[#17211f] sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader />
        <PacingStrip />
        <AttentionCard
          onCallScheduled={handleCallScheduled}
          onCallCompleted={handleCallCompleted}
        />
        <ConfirmationTrail actions={actions} />
      </div>
    </main>
  );
}