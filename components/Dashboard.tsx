"use client";

import { useEffect, useRef, useState } from "react";
import { Moon } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import AttentionCard from "@/components/AttentionCard";
import ConfirmationTrail from "@/components/ConfirmationTrail";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";
import type { Action, PacingDay, Patient, Provider } from "@/lib/types";

type DashboardProps = {
  patient: Patient;
  provider: Provider;
  pacing: PacingDay[];
  initialActions: Action[];
};

export default function Dashboard({ patient, provider, pacing, initialActions }: DashboardProps) {
  const [actions, setActions] = useState<Action[]>(initialActions);
  // Seeded in the initializer so a proposed row present at load renders the
  // notice card in the server HTML too — not after a client-effect flash.
  const [noticeActionId, setNoticeActionId] = useState<string | null>(
    () => initialActions.find((a) => a.status === "proposed")?.id ?? null,
  );
  const resolvedNoticeIds = useRef(new Set<string>());

  useEffect(() => {
    const channel = supabase
      .channel("actions-feed")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "actions", filter: `patient_id=eq.${patient.id}` },
        (payload) => {
          setActions((current) => {
            if (payload.eventType === "INSERT") {
              const row = payload.new as Action;
              return current.some((a) => a.id === row.id) ? current : [row, ...current];
            }
            if (payload.eventType === "UPDATE") {
              const row = payload.new as Action;
              return current.map((a) => (a.id === row.id ? row : a));
            }
            // DELETE payloads carry only the old row's primary key.
            const oldRow = payload.old as Partial<Action>;
            return current.filter((a) => a.id !== oldRow.id);
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [patient.id]);

  // Latch onto a proposed action once and keep the card mounted through its
  // whole flow — resolution deletes the proposed row, and that Realtime
  // DELETE must never unmount the card mid-call. The card is only replaced
  // when a genuinely new (unresolved, different-id) proposed row appears.
  useEffect(() => {
    const proposed = actions.find(
      (a) => a.status === "proposed" && !resolvedNoticeIds.current.has(a.id) && a.id !== noticeActionId,
    );
    if (proposed) setNoticeActionId(proposed.id);
  }, [actions, noticeActionId]);

  return (
    <main className="min-h-screen bg-surface px-5 py-8 text-ink sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader patient={patient} />
        <PacingStrip pacing={pacing} actions={actions} />
        {noticeActionId ? (
          <AttentionCard
            key={noticeActionId}
            noticeActionId={noticeActionId}
            patientId={patient.id}
            providerId={provider.id}
            providerName={provider.name}
            onResolved={() => resolvedNoticeIds.current.add(noticeActionId)}
          />
        ) : (
          <section className="rounded-3xl border border-card-border bg-card p-6 shadow-sm">
            <p className="flex items-center gap-2 text-sm font-medium text-accent-ink">
              <Moon size={16} />
              All quiet
            </p>
            <h2 className="mt-1 text-2xl font-semibold">Nothing needs your attention right now.</h2>
            <p className="mt-3 max-w-2xl leading-7 text-ink-muted">
              Kuno is keeping an eye on things and will check in if anything comes up.
            </p>
          </section>
        )}
        <ConfirmationTrail actions={actions} />
      </div>
    </main>
  );
}
