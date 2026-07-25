"use client";

import { useState } from "react";
import { HeartHandshake, MessageCircle, PhoneCall } from "lucide-react";
import LiveCallView from "@/components/LiveCallView";

type CheckInState =
  | "notice"
  | "chat"
  | "access"
  | "handoff"
  | "calling"
  | "completed";

type AttentionCardProps = {
  onCallScheduled: () => void;
  onCallCompleted: () => void;
};

export default function AttentionCard({
  onCallScheduled,
  onCallCompleted,
}: AttentionCardProps) {
  const [state, setState] = useState<CheckInState>("notice");

  if (state === "handoff") {
    return (
      <section className="rounded-3xl border border-[#d8c9e8] bg-[#f4eef9] p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <HeartHandshake className="mt-1 text-[#76548f]" />
          <div>
            <p className="text-sm font-medium text-[#76548f]">
              Kuno has stepped back
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              Juno&apos;s support tools are better placed to help here.
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-[#5e4b6d]">
              Kuno has not made a call or taken any action. Juno can support
              you with this moment.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (state === "calling") {
    return (
        <LiveCallView
        onComplete={() => {
            onCallCompleted();
            setState("completed");
        }}
        />
    );
    }

  if (state === "completed") {
    return (
      <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-1 text-[#17685f]" />
          <div>
            <p className="text-sm font-medium text-[#26756b]">
              Call completed
            </p>
            <h2 className="mt-1 text-2xl font-semibold">
              Riverside GP Practice confirmed the request.
            </h2>
            <p className="mt-3 leading-7 text-[#3d5751]">
              The repeat prescription authorisation for propranolol will be processed today.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (state === "access") {
    return (
      <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
        <p className="text-sm font-medium text-[#26756b]">
          Kuno understood
        </p>
        <h2 className="mt-1 text-2xl font-semibold">
          Access barrier — the repeat prescription needs re-authorising.
        </h2>
        <p className="mt-3 max-w-2xl leading-7 text-[#3d5751]">
          Kuno can call Riverside GP Practice and ask them to process the
          repeat authorisation for propranolol.
        </p>
        <button
          onClick={() => {
            onCallScheduled();
            setState("calling");
            }}
          className="mt-5 rounded-xl bg-[#17685f] px-5 py-3 font-medium text-white transition hover:bg-[#10554e]"
        >
          Yes, make the call
        </button>
      </section>
    );
  }

  if (state === "chat") {
    return (
      <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-medium text-[#26756b]">
          <MessageCircle size={16} />
          Kuno check-in
        </p>
        <div className="mt-4 max-w-2xl rounded-2xl bg-white p-4 leading-7 text-[#294640] shadow-sm">
          I noticed a few missed evening doses recently — no judgment. What
          got in the way?
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            onClick={() => setState("access")}
            className="rounded-xl border border-[#b9d5ce] bg-white px-4 py-3 text-left text-sm font-medium text-[#245e56] transition hover:bg-[#f4faf8]"
          >
            I couldn&apos;t get my prescription
          </button>
          <button
            onClick={() => setState("access")}
            className="rounded-xl border border-[#b9d5ce] bg-white px-4 py-3 text-left text-sm font-medium text-[#245e56] transition hover:bg-[#f4faf8]"
          >
            My routine was disrupted
          </button>
          <button
            onClick={() => setState("handoff")}
            className="rounded-xl border border-[#d8c9e8] bg-white px-4 py-3 text-left text-sm font-medium text-[#76548f] transition hover:bg-[#faf7fc]"
          >
            I&apos;m feeling overwhelmed
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-[#c8dfd9] bg-[#eaf5f1] p-6 shadow-sm">
      <p className="text-sm font-medium text-[#26756b]">Kuno noticed</p>
      <h2 className="mt-1 text-2xl font-semibold">
        A few evening doses were missed
      </h2>
      <p className="mt-3 max-w-2xl leading-7 text-[#3d5751]">
        No judgment—Kuno can help work out what got in the way and, if you
        want, take care of the practical next step.
      </p>
      <button
        onClick={() => setState("chat")}
        className="mt-5 rounded-xl bg-[#17685f] px-5 py-3 font-medium text-white transition hover:bg-[#10554e]"
      >
        Start check-in
      </button>
    </section>
  );
}