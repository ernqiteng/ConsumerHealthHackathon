"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { MessageCircle, Phone } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import ForestIllustration from "@/components/ForestIllustration";
import GamificationRow from "@/components/GamificationRow";
import KunoNoticeBar from "@/components/KunoNoticeBar";
import TodaysPlanCard from "@/components/TodaysPlanCard";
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
  // Chinese by default per current demo prep. Purely a UI/prompt choice for
  // the check-in Kuno's notice bar links into — doesn't touch the
  // receptionist-call path at all.
  const [language] = useState("zh");

  // Merge a row into local state by id, newest-first. The call itself is
  // placed from /checkin and /call/[actionId] (separate pages, p2&3.md Phase
  // 5) — this Realtime subscription is how their result reaches Home, no
  // callback chain needed across the navigation.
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
        // Leave patientContext null — Kuno's notice bar stays hidden until
        // real IDs are available (e.g. Supabase not seeded yet).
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
        // Leave days null — TodaysPlanCard shows its loading skeleton.
      });

    return () => {
      cancelled = true;
    };
  }, [patientContext]);

  // Live updates: any INSERT/UPDATE on this patient's actions (from the
  // notice cron, /api/act, the post-call webhook, or another tab) lands here
  // without a refresh — this is what flips Home from its opening state into
  // the updated state while the patient is looking at it.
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

  // Opening state: Juno flagged something (a missed dose) and Kuno hasn't
  // acted yet — the amber notice bar is Kuno's own entry point. Updated
  // state: Kuno has already acted — the notice bar retires, the badge and
  // the booked entry in Today's plan carry the story instead.
  //
  // "proposed" is Juno's raw flag, before Kuno has done anything with it —
  // every other status (scheduled/calling/completed/handed_back/failed)
  // means Kuno has actually engaged. This distinction matters: a fresh
  // reseed already has a "proposed" row (the seeded missed-dose flag), which
  // a plain `actions.length > 0` check would wrongly read as "already
  // acted," hiding the notice bar and showing the badge before anything
  // has happened.
  const kunoHasActed = actions.some((action) => action.status !== "proposed");
  const showNotice = Boolean(patientContext?.medication) && !kunoHasActed;

  return (
    <main className="flex min-h-screen flex-col bg-[#6EA653]">
      <div className="relative">
        <div className="h-70 sm:h-80">
          <ForestIllustration />
        </div>
        <div className="absolute inset-x-0 top-0">
          <GamificationRow showUpdateBadge={kunoHasActed} />
        </div>
      </div>

      <div className="flex-1 space-y-3 px-4 pt-3 pb-28">
        {showNotice && <KunoNoticeBar language={language} />}

        <TodaysPlanCard days={days} actions={actions} />

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 font-bold text-ink shadow-md transition active:scale-[0.98] active:bg-white/90"
          >
            <MessageCircle size={19} />
            Text
          </button>
          <button
            type="button"
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-3.5 font-bold text-ink shadow-md transition active:scale-[0.98] active:bg-white/90"
          >
            <Phone size={19} />
            Call
          </button>
        </div>
      </div>

      <div className="fixed right-5 bottom-20 z-10 h-14 w-14 overflow-hidden rounded-full border-2 border-white bg-white shadow-lg">
        <Image src="/mascot.jpg" alt="Juno's mascot" fill className="object-cover" sizes="56px" />
      </div>

      <div className="sticky bottom-0 z-20">
        <BottomNav />
      </div>
    </main>
  );
}
