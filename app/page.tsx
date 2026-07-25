"use client";

import { useCallback, useEffect, useState } from "react";
import AttentionCard from "@/components/AttentionCard";
import ConfirmationTrail from "@/components/ConfirmationTrail";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";
import { initialActions, schedulePrescriptionCall } from "@/lib/mockApi";
import type { Action } from "@/lib/types";

type PatientContext = {
  patientId: string;
  providerId: string;
  providerName: string;
};

export default function Home() {
  const [actions, setActions] = useState(initialActions);
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/patient")
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        if (!cancelled) {
          setPatientContext({
            patientId: data.patientId,
            providerId: data.providerId,
            providerName: data.providerName,
          });
        }
      })
      .catch(() => {
        // Leave patientContext null — AttentionCard disables the call button
        // until real IDs are available (e.g. Supabase not seeded yet).
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCallScheduled = useCallback(() => {
    setActions((currentActions) => [
      schedulePrescriptionCall(),
      ...currentActions,
    ]);
  }, []);

  const handleCallCompleted = useCallback(
    (result: { actionId: string; summary: string | null; transcript: string | null }) => {
      setActions((currentActions) => {
        const withoutPlaceholder = currentActions.filter(
          (action) => action.id !== "live-prescription-call"
        );
        const placeholder = currentActions.find(
          (action) => action.id === "live-prescription-call"
        );
        const realAction: Action = {
          id: result.actionId,
          patient_id: patientContext?.patientId ?? placeholder?.patient_id ?? "",
          type: "prescription_chase",
          status: "completed",
          scheduled_for: placeholder?.scheduled_for ?? null,
          rescheduled_from: null,
          call_brief: placeholder?.call_brief ?? null,
          conversation_id: null,
          confirmation_transcript: result.transcript,
          summary: result.summary,
          created_at: new Date().toISOString(),
        };
        return [realAction, ...withoutPlaceholder];
      });
    },
    [patientContext]
  );

  return (
    <main className="min-h-screen bg-surface px-5 py-8 text-ink sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader />
        <PacingStrip patientId={patientContext?.patientId ?? null} />
        <AttentionCard
          patientId={patientContext?.patientId ?? null}
          providerId={patientContext?.providerId ?? null}
          providerName={patientContext?.providerName ?? "Riverside GP Practice"}
          onCallScheduled={handleCallScheduled}
          onCallCompleted={handleCallCompleted}
        />
        <ConfirmationTrail actions={actions} />
      </div>
    </main>
  );
}