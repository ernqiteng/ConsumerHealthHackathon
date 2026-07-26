import { textToSpeech } from "@/lib/elevenlabs";

export const runtime = "nodejs";

// Speaks Kuno's check-in replies aloud in voice mode — see app/checkin/page.tsx.
export async function POST(req: Request) {
  const { text } = await req.json().catch(() => ({}));
  if (!text || typeof text !== "string" || !text.trim()) {
    return Response.json({ error: "text is required" }, { status: 400 });
  }

  try {
    const audio = await textToSpeech(text.trim());
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg" } });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Text-to-speech failed" },
      { status: 502 },
    );
  }
}
