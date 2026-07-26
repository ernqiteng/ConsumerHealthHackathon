// Shared by LiveCallView (mid-call) and the completed-call page (the final
// log) — lib/elevenlabs.ts's formatTranscript() and the mock call script both
// produce "Speaker: text" lines, so both consumers need the same parser.
export type TranscriptTurn = { speaker: "kuno" | "other"; text: string; pacingHighlight?: boolean };

// Kuno's pacing-negotiation turn is flagged via a "protected" keyword match
// rather than an exact string — the real receptionist-call agent's wording is
// genuinely dynamic (it calls check_pacing_window live, not hardcoded), but
// its prompt consistently has it cite "protected rest day" when declining a
// proposed date, so this keyword reliably catches that turn either way.
export function parseTranscriptLine(line: string): TranscriptTurn {
  const idx = line.indexOf(":");
  if (idx === -1) return { speaker: "other", text: line };
  const label = line.slice(0, idx).trim();
  const speaker: "kuno" | "other" = label === "Kuno" ? "kuno" : "other";
  const text = line.slice(idx + 1).trim();
  return { speaker, text, pacingHighlight: speaker === "kuno" && /protected/i.test(text) };
}

export function parseTranscript(transcript: string): TranscriptTurn[] {
  return transcript.split("\n").filter(Boolean).map(parseTranscriptLine);
}
