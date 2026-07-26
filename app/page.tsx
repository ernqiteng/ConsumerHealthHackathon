"use client";

import { useCallback, useEffect, useState } from "react";
import AttentionCard from "@/components/AttentionCard";
import ConfirmationTrail from "@/components/ConfirmationTrail";
import PatientHeader from "@/components/PatientHeader";
import PacingStrip from "@/components/PacingStrip";
import { supabase } from "@/lib/supabase/client";
import type { Action, PacingDay } from "@/lib/types";

type PatientContext = {
  patientId: string;
  providerId: string;
  providerName: string;
  patientName: string;
  conditions: string[];
  medication: string | null;
};

function dayOffset(startStr: string, n: number) {
  const d = new Date(`${startStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export default function Home() {
  const [actions, setActions] = useState<Action[]>([]);
  const [days, setDays] = useState<PacingDay[] | null>(null);
  const [patientContext, setPatientContext] = useState<PatientContext | null>(null);
  // Yorùbá by default per current demo prep — switch via the header selector
  // (e.g. to Chinese) any time before the demo; purely a UI/prompt choice,
  // doesn't touch the receptionist-call path at all.
  const [language, setLanguage] = useState("yo");

  // Merge a row into local state by id, newest-first. Used by both the
  // Realtime subscription and the direct call-completion callback, so
  // whichever arrives first wins and the other becomes a harmless no-op.
  const upsertAction = useCallback((row: Action) => {
    setActions((current) => {
      const rest = current.filter((a) => a.id !== row.id);
      return [row, ...rest].sort((a, b) => b.created_at.localeCompare(a.created_at));
    });
  }, []);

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
            patientName: data.patientName,
            conditions: data.conditions ?? [],
            medication: data.medication ?? null,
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

  // Initial load: real pacing week + real actions in one request.
  useEffect(() => {
    if (!patientContext) return;
    let cancelled = false;

    fetch(`/api/pacing-week?patientId=${encodeURIComponent(patientContext.patientId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data: { days: PacingDay[]; actions: Action[]; start: string }) => {
        if (cancelled) return;
        // A missing date means "open" (same rule /api/pacing-window applies) —
        // synthesize the full 7-day window and overlay the real rows.
        const byDate = new Map(data.days.map((d) => [d.date, d]));
        setDays(
          [0, 1, 2, 3, 4, 5, 6].map((n) => {
            const date = dayOffset(data.start, n);
            return (
              byDate.get(date) ?? {
                id: `open-${date}`,
                patient_id: patientContext.patientId,
                date,
                protected: false,
                reason: null,
              }
            );
          }),
        );
        setActions(
          [...data.actions].sort((a, b) => b.created_at.localeCompare(a.created_at)),
        );
      })
      .catch(() => {
        // Leave days null — PacingStrip shows its loading skeleton.
      });

    return () => {
      cancelled = true;
    };
  }, [patientContext]);

  // Live updates: any INSERT/UPDATE on this patient's actions (from the
  // notice cron, /api/act, the post-call webhook, or another tab) lands here
  // without a refresh. The actions table is in the supabase_realtime
  // publication (verified directly against pg_publication_tables).
  useEffect(() => {
    if (!patientContext) return;

    const channel = supabase
      .channel(`actions-${patientContext.patientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "actions",
          filter: `patient_id=eq.${patientContext.patientId}`,
        },
        (payload) => {
          const row = payload.new as Action;
          if (row?.id) upsertAction(row);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [patientContext, upsertAction]);

  const handleCallCompleted = useCallback(
    (result: { actionId: string; summary: string | null; transcript: string | null }) => {
      const existing = actions.find((a) => a.id === result.actionId);
      upsertAction({
        id: result.actionId,
        patient_id: patientContext?.patientId ?? "",
        type: "prescription_chase",
        status: "completed",
        scheduled_for: existing?.scheduled_for ?? null,
        rescheduled_from: existing?.rescheduled_from ?? null,
        call_brief: existing?.call_brief ?? null,
        conversation_id: existing?.conversation_id ?? null,
        confirmation_transcript: result.transcript,
        summary: result.summary,
        created_at: existing?.created_at ?? new Date().toISOString(),
      });
    },
    [actions, patientContext, upsertAction],
  );

  return (
    <main className="min-h-screen bg-surface px-5 py-8 text-ink sm:px-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <PatientHeader
          patientName={patientContext?.patientName}
          conditions={patientContext?.conditions}
          language={language}
          onLanguageChange={setLanguage}
        />
        <PacingStrip days={days} actions={actions} />
        <AttentionCard
          key={language}
          patientId={patientContext?.patientId ?? null}
          providerId={patientContext?.providerId ?? null}
          providerName={patientContext?.providerName ?? "Riverside GP Practice"}
          medication={patientContext?.medication ?? null}
          language={language}
          onCallCompleted={handleCallCompleted}
        />
        <ConfirmationTrail actions={actions} />
      </div>
    </main>
  );
}
