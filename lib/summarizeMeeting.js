// Meeting summaries powered by the UniVersAI assistant: lib/summarizeMeeting.js
// Server-side helper - call it from a route after a meeting ends.
// Runs entirely inside the project via the native /api/ai engine.

const AI_ROUTE = "/api/ai";

/**
 * Summarise a meeting transcript or chat log in Arabic.
 * @param transcript  the meeting transcript / chat log text
 * @param language    "ar" (default) or "en"
 * @param baseUrl     origin prefix when called server-side (e.g. https://…)
 * @returns {Promise<{summary: string, actionItems: string[], raw: string}>}
 */
export async function summarizeMeeting(transcript, language = "ar", baseUrl = "") {
  const prompt =
    language === "ar"
      ? "لخّص نص هذا الاجتماع في فقرة قصيرة، ثم اكتب قائمة بنقاط العمل (كل نقطة تبدأ بـ -). لا تضف معلومات غير موجودة في النص."
      : "Summarise this meeting in one short paragraph, then list action items as '- ' bullets. Add nothing that is not in the text.";

  const res = await fetch(baseUrl + AI_ROUTE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: [
        { role: "user", content: `${prompt}\n\n---\n\n${transcript.slice(0, 12000)}` },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`Assistant service responded ${res.status}`);
  }
  // The native engine streams SSE — assemble the reply text.
  const body = await res.text();
  let raw = "";
  for (const line of body.split("\n")) {
    if (!line.startsWith("data: ")) continue;
    try {
      const j = JSON.parse(line.slice(6));
      if (j.delta) raw += j.delta;
    } catch {}
  }
  const lines = raw.split("\n");
  const actionItems = lines
    .filter((l) => /^\s*[-*•]/.test(l))
    .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim());
  const summary = lines.filter((l) => !/^\s*[-*•]/.test(l)).join("\n").trim();
  return { summary, actionItems, raw };
}
