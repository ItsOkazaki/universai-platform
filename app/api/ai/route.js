// UniVersAI native AI engine endpoint (App Router adapter).
// The multi-provider assistant engine (lib/aiengine/chat.js) runs fully inside
// the project — no external assistant service. The browser talks only to this
// route: SSE in, SSE out.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import handler from "../../../lib/aiengine/chat";

export async function POST(r) {
  // Auth gate: only signed-in sessions may use the AI bridge (prevents open-proxy abuse).
  const token = (r.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const sb = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "https://zcebmvpgyqmotfijulgs.supabase.co",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_AkQO0IG1APlNa8SUJafh5w_xpuRwNoR",
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    const { data, error } = await sb.auth.getUser(token);
    if (error || !data?.user) throw new Error("invalid token");
  } catch {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  let body;
  try {
    body = await r.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // The workspace always expects SSE — force streaming on like the old bridge did.
  body.stream = true;

  const req = {
    method: "POST",
    headers: Object.fromEntries(r.headers.entries()),
    body,
  };

  let status = 200;
  let ctype = "text/event-stream; charset=utf-8";
  let cache = "no-cache, no-transform";
  let controller = null;
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(c) { controller = c; },
    cancel() { controller = null; },
  });
  const push = (s) => { try { if (controller) controller.enqueue(enc.encode(s)); } catch {} };
  const close = () => { try { if (controller) controller.close(); } catch {} controller = null; };

  const res = {
    setHeader(k, v) {
      if (/content-type/i.test(k)) ctype = v;
      if (/cache-control/i.test(k)) cache = v;
    },
    writeHead(s, h) {
      status = s || 200;
      if (h) {
        if (h["Content-Type"]) ctype = h["Content-Type"];
        if (h["Cache-Control"]) cache = h["Cache-Control"];
      }
      return res;
    },
    write(chunk) { push(typeof chunk === "string" ? chunk : String(chunk)); return true; },
    end() { close(); },
    status(s) {
      status = s;
      return {
        json(o) {
          ctype = "application/json";
          push(JSON.stringify(o));
          close();
          return new Response(null, { status: s });
        },
      };
    },
  };

  Promise.resolve(handler(req, res))
    .catch(() => {})
    .finally(() => close());

  return new Response(stream, {
    status,
    headers: { "Content-Type": ctype, "Cache-Control": cache },
  });
}
