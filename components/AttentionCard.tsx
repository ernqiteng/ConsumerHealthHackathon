"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import { motion } from "framer-motion";
import { HeartHandshake, MessageCircle, PhoneCall, Square, Volume2 } from "lucide-react";
import LiveCallView from "@/components/LiveCallView";
import ReadAloudText from "@/components/ReadAloudText";
import { useReadAloud } from "@/lib/useReadAloud";

type CheckInState =
  | "notice"
  | "chat"
  | "access"
  | "handoff"
  | "calling"
  | "completed";

type ChatPhase = "typing" | "revealed";

const KUNO_MESSAGE =
  "I noticed a few missed evening doses recently — no judgment. What got in the way?";
const KUNO_WORDS = KUNO_MESSAGE.split(" ");

type AttentionCardProps = {
  onCallScheduled: () => void;
  onCallCompleted: () => void;
};

export default function AttentionCard({
  onCallScheduled,
  onCallCompleted,
}: AttentionCardProps) {
  const [state, setState] = useState<CheckInState>("notice");
  const [chatPhase, setChatPhase] = useState<ChatPhase>("typing");
  const [revealedWords, setRevealedWords] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const kunoMessageReadAloud = useReadAloud(KUNO_MESSAGE);

  useEffect(() => {
    if (state !== "chat") kunoMessageReadAloud.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (state !== "chat" || chatPhase !== "typing") return;

    const typingTimer = window.setTimeout(() => {
      setChatPhase("revealed");
    }, 900);

    return () => window.clearTimeout(typingTimer);
  }, [state, chatPhase]);

  useEffect(() => {
    if (chatPhase !== "revealed" || revealedWords >= KUNO_WORDS.length) return;

    const wordTimer = window.setTimeout(() => {
      setRevealedWords((current) => current + 1);
    }, 55);

    return () => window.clearTimeout(wordTimer);
  }, [chatPhase, revealedWords]);

  const handleFreeTextSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (!inputValue.trim()) return;
    setInputValue("");
    setState("access");
  };

  if (state === "handoff") {
    return (
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <HeartHandshake className="mt-1 text-green-strong" />
          <div>
            <p className="text-sm font-semibold text-green-strong">
              Kuno has stepped back
            </p>
            <h2 className="mt-1 text-2xl font-bold text-green-ink">
              Juno&apos;s support tools are better placed to help here.
            </h2>
            <ReadAloudText
              text="Kuno has not made a call or taken any action. Juno can support you with this moment."
              leadIn="Kuno has stepped back. Juno's support tools are better placed to help here."
              className="mt-3 max-w-2xl leading-7 text-green-ink/80"
              buttonClassName="bg-card text-green-strong hover:bg-green-soft"
            />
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
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <PhoneCall className="mt-1 text-green-strong" />
          <div>
            <p className="text-sm font-semibold text-green-ink">
              Call completed
            </p>
            <h2 className="mt-1 text-2xl font-bold text-green-ink">
              Riverside GP Practice confirmed the request.
            </h2>
            <ReadAloudText
              text="The repeat prescription authorisation for propranolol will be processed today."
              leadIn="Call completed. Riverside GP Practice confirmed the request."
              className="mt-3 leading-7 text-green-ink/80"
              buttonClassName="bg-card text-green-strong hover:bg-green-soft"
            />
          </div>
        </div>
      </section>
    );
  }

  if (state === "access") {
    return (
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <p className="text-sm font-semibold text-green-ink">
          Kuno understood
        </p>
        <h2 className="mt-1 text-2xl font-bold text-green-ink">
          Access barrier — the repeat prescription needs re-authorising.
        </h2>
        <ReadAloudText
          text="Kuno can call Riverside GP Practice and ask them to process the repeat authorisation for propranolol."
          leadIn="Kuno understood. Access barrier — the repeat prescription needs re-authorising."
          className="mt-3 max-w-2xl leading-7 text-green-ink/80"
          buttonClassName="bg-card text-green-strong hover:bg-green-soft"
        />
        <button
          onClick={() => {
            onCallScheduled();
            setState("calling");
          }}
          className="mt-5 rounded-full bg-green-strong px-6 py-3 font-semibold text-white transition hover:bg-green-strong-hover"
        >
          Yes, make the call
        </button>
      </section>
    );
  }

  if (state === "chat") {
    const messageRevealed = chatPhase === "revealed" && revealedWords >= KUNO_WORDS.length;

    return (
      <section className="rounded-3xl bg-green p-6 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-semibold text-green-ink">
          <MessageCircle size={16} />
          Kuno check-in
        </p>
        <div className="mt-4 max-w-2xl rounded-2xl bg-card p-4 leading-7 text-ink shadow-sm">
          {chatPhase === "typing" ? (
            <div className="flex gap-1 py-1">
              {[0, 1, 2].map((dot) => (
                <motion.span
                  key={dot}
                  className="h-2 w-2 rounded-full bg-ink-subtle"
                  animate={{ y: [0, -4, 0] }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    delay: dot * 0.15,
                    ease: "easeInOut",
                  }}
                />
              ))}
            </div>
          ) : (
            KUNO_WORDS.slice(0, revealedWords).map((word, index) => (
              <span
                key={index}
                className={
                  index === kunoMessageReadAloud.activeWordIndex
                    ? "-mx-0.5 rounded px-0.5 bg-ink/10"
                    : undefined
                }
              >
                {word}
                {index < revealedWords - 1 ? " " : ""}
              </span>
            ))
          )}
        </div>

        {messageRevealed && (
          <>
            {kunoMessageReadAloud.isSupported && (
              <button
                type="button"
                onClick={kunoMessageReadAloud.toggle}
                aria-pressed={kunoMessageReadAloud.isSpeaking}
                aria-label={
                  kunoMessageReadAloud.isSpeaking ? "Stop reading aloud" : "Read aloud"
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-green-strong transition hover:bg-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-strong"
              >
                {kunoMessageReadAloud.isSpeaking ? <Square size={13} /> : <Volume2 size={14} />}
                {kunoMessageReadAloud.isSpeaking ? "Stop" : "Listen"}
              </button>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <button
                onClick={() => setState("access")}
                className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-green-ink shadow-sm transition hover:bg-green-soft"
              >
                I couldn&apos;t get my prescription
              </button>
              <button
                onClick={() => setState("access")}
                className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-green-ink shadow-sm transition hover:bg-green-soft"
              >
                My routine was disrupted
              </button>
              <button
                onClick={() => setState("handoff")}
                className="rounded-full bg-card px-4 py-3 text-left text-sm font-semibold text-green-strong shadow-sm transition hover:bg-green-soft"
              >
                I&apos;m feeling overwhelmed
              </button>
            </div>

            <form onSubmit={handleFreeTextSubmit} className="mt-4 flex gap-2">
              <input
                value={inputValue}
                onChange={(event) => setInputValue(event.target.value)}
                placeholder="Or type what happened…"
                className="flex-1 rounded-full bg-card px-4 py-3 text-sm text-ink shadow-sm placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-green-strong"
              />
              <button
                type="submit"
                disabled={!inputValue.trim()}
                className="rounded-full bg-green-strong px-5 py-3 text-sm font-semibold text-white transition hover:bg-green-strong-hover disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-green p-6 shadow-sm">
      <div className="flex gap-3">
        <span className="mt-1 text-2xl leading-none" aria-hidden>
          🌙
        </span>
        <div>
          <p className="text-sm font-semibold text-green-ink">Kuno noticed</p>
          <h2 className="mt-1 text-2xl font-bold text-green-ink">
            A few evening doses were missed
          </h2>
          <ReadAloudText
            text="No judgment—Kuno can help work out what got in the way and, if you want, take care of the practical next step."
            leadIn="Kuno noticed. A few evening doses were missed."
            className="mt-3 max-w-2xl leading-7 text-green-ink/80"
            buttonClassName="bg-card text-green-strong hover:bg-green-soft"
          />
          <button
            onClick={() => {
              setChatPhase("typing");
              setRevealedWords(0);
              setState("chat");
            }}
            className="mt-5 rounded-full bg-green-strong px-6 py-3 font-semibold text-white transition hover:bg-green-strong-hover"
          >
            Start check-in
          </button>
        </div>
      </div>
    </section>
  );
}
