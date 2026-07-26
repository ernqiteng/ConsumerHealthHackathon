"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PhoneCall } from "lucide-react";
import LiveCallView from "@/components/LiveCallView";
import ReadAloudText from "@/components/ReadAloudText";

const MOCK_MODE = process.env.NEXT_PUBLIC_MOCK_SCREENS === "1";

type PatientContext = {
  patientId: string;
  providerId: string;
  medication: string | null;
};

export default function CallPage() {
  const params = useParams<{ actionId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const providerName = searchParams.get("provider") ?? "the GP practice";
  const medicationLabel = searchParams.get("medication") ?? "your prescription";

  const [callSummary, setCallSummary] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [patient, setPatient] = useState<PatientContext | null>(null);

  // Needed only for retry (placing a fresh call) — this page otherwise has
  // no reason to know patient/provider IDs.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/patient")
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        if (!cancelled) {
          setPatient({
            patientId: data.patientId,
            providerId: data.providerId,
            medication: data.medication ?? null,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRetry = async () => {
    if (MOCK_MODE) {
      router.replace(
        `/call/mock-action-id?provider=${encodeURIComponent(providerName)}&medication=${encodeURIComponent(medicationLabel)}`,
      );
      return;
    }
    if (!patient?.patientId || !patient?.providerId) return;
    const res = await fetch("/api/act", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: patient.patientId,
        providerId: patient.providerId,
        type: "prescription_chase",
        medication: patient.medication,
      }),
    });
    if (!res.ok) return;
    const { actionId } = await res.json();
    router.replace(
      `/call/${actionId}?provider=${encodeURIComponent(providerName)}&medication=${encodeURIComponent(medicationLabel)}`,
    );
  };

  if (completed) {
    return (
      <main className="min-h-screen bg-green-soft px-5 py-8 sm:px-10">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-start gap-3">
            <PhoneCall className="mt-1 text-green-strong" />
            <div>
              <p className="text-sm font-semibold text-green-ink">Call completed</p>
              <h2 className="mt-1 text-2xl font-bold text-green-ink">
                {providerName} confirmed the request.
              </h2>
              <ReadAloudText
                text={
                  callSummary ??
                  `The repeat prescription authorisation for ${medicationLabel} will be processed today.`
                }
                leadIn={`Call completed. ${providerName} confirmed the request.`}
                className="mt-3 leading-7 text-green-ink/80"
                buttonClassName="bg-card text-green-strong hover:bg-green-soft"
              />
              <Link
                href="/"
                className="mt-5 inline-block rounded-full bg-green-strong px-6 py-3 font-semibold text-white transition hover:bg-green-strong-hover"
              >
                Back to dashboard
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-kuno-surface px-5 py-8 sm:px-10">
      <div className="mx-auto max-w-2xl">
        <LiveCallView
          actionId={params.actionId}
          providerName={providerName}
          onRetry={handleRetry}
          onComplete={({ summary }) => {
            setCallSummary(summary);
            setCompleted(true);
          }}
        />
      </div>
    </main>
  );
}
