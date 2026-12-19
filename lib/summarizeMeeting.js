// Meeting summaries powered by the UniVersAI assistant: lib/summarizeMeeting.js
// Server-side helper - call it from a route after a meeting ends.

const SA6I_CHAT = "https://sa6i-ai.vercel.app/api/chat";

/**
 * Summarise a meeting transcript or chat log in Arabic.
 * @param transcript  the meeting transcript / chat log text
 * @param language    "ar" (default) or "en"
 * @returns {Promise<{summary: string, actionItems: string[], raw: string}>}
 */
export async function summarizeMeeting(transcript, language = "ar") {
  const prompt =
    language === "ar"
      ? "لخّص نص هذا الاجتماع في فقرة قصيرة، ثم اكتب قائمة بنقاط العمل (كل نقطة تبدأ بـ -). لا تضف معلومات غير موجودة في النص."
      : "Summarise this meeting in one short paragraph, then list action items as '- ' bullets. Add nothing that is not in the text.";

  const res = await fetch(SA6I_CHAT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(process.env.UNIVERSAI_APP_KEY ? { "X-UniVersAI-Key": process.env.UNIVERSAI_APP_KEY } : {}),
    },
    body: JSON.stringify({
      messages: [
        { role: "user", content: `${prompt}\n\n---\n\n${transcript.slice(0, 12000)}` },
      ],
      mode: "general",
      stream: false,
    }),
  });

  if (!res.ok) {
    throw new Error(`Assistant service responded ${res.status}`);
  }
  const data = await res.json();
  const raw = data.reply || "";
  const lines = raw.split("\n");
  const actionItems = lines
    .filter((l) => /^\s*[-*•]/.test(l))
    .map((l) => l.replace(/^\s*[-*•]\s*/, "").trim());
  const summary = lines.filter((l) => !/^\s*[-*•]/.test(l)).join("\n").trim();
  return { summary, actionItems, raw };
}
