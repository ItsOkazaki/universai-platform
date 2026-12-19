// UniVersAI -> AI assistant bridge (App Router, Next.js 13+)
// Server-to-server proxy: the browser talks only to this route, so no CORS and no
// exposed keys. Set SA6I_APP_KEY in the platform's Vercel env if the assistant gate is on.

export const runtime = "nodejs";

const SA6I_CHAT = "https://sa6i-ai.vercel.app/api/chat";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const upstream = await fetch(SA6I_CHAT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
      ...(process.env.UNIVERSAI_APP_KEY ? { "X-UniVersAI-Key": process.env.UNIVERSAI_APP_KEY } : {}),
    },
    body: JSON.stringify({
      messages: body.messages,
      mode: body.mode || "general",
      stream: true,
    }),
  });

  // Pass the SSE stream straight through.
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
