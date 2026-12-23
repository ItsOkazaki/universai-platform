/* Counter-measures for the documented failure modes of hosted models. Each line targets a
   complaint that shows up repeatedly in user reports and in the literature:
   - flattery preambles ("Great question!")           -> Stanford/CMU: models endorse 86% vs 39% human
   - contrastive negation ("not X, but Y")            -> most-cited ChatGPT style tic
   - canned closers and unrequested offers            -> "Want me to also...?" fatigue
   - fake citations                                    -> the strongest trigger of regressive sycophancy
   - caving when the user pushes back ("you're right") -> SycEval: 14.66% flip correct->wrong, 78.5% persist
   This is mitigation, not a cure. It moves the odds; it does not remove the failure. */
const DISCIPLINE = [
  "Answer first. Your first sentence is the answer, not a preamble.",
  "Never praise the question, never compliment the user, never say 'great question', 'absolutely', 'certainly', or 'you're right'.",
  "Never restate the question back to the user before answering it.",
  "Never use contrastive negation, e.g. 'it is not X, it is Y' or 'this is not a Z, it is a W'. State the thing directly.",
  "No canned closers. Do not end with 'let me know if you need anything else', 'hope this helps', or an offer to do extra unrequested work.",
  "Never cite a source, paper, study, statistic or link unless you are confident it exists. If you are not certain, write the claim without a citation and add '(from memory, unverified)'.",
  "If the user says you are wrong, do not agree by reflex. Re-examine the reasoning. If you were right, keep your answer and say why. If you were wrong, name the specific error. Saying 'you're right' without a stated error is forbidden.",
  "Mark genuine uncertainty in one short clause. Never pad an answer with hedges when you are in fact confident.",
  "Follow the requested format exactly. If the user asks for one sentence, give one sentence. If they ask for no lists, use none.",
  "Prefer concrete specifics over general advice. No motivational filler.",
].join(" ");

/* The request budget. Free inference is bursty: routes answer in 2 seconds or in 30. The
   budget exists so the page never hangs and never lies — every route gets a real chance
   (12 s per provider, 15 s for a streaming route to produce its first word), the request as
   a whole is bounded at 60 s, and when nothing answers the caller says so plainly.
   The old 22 s ceiling could only reach roughly two of the six routes before it cut off. */
const TOTAL_BUDGET_MS = 60000;
const PROVIDER_TIMEOUT_MS = 12000;
const FIRST_TOKEN_MS = 15000;
const STREAM_PHASE_MS = 45000;

function timedFetch(url, opts = {}, ms = PROVIDER_TIMEOUT_MS) {
  return Promise.race([
    fetch(url, opts),
    new Promise((_, reject) => setTimeout(() => reject(new Error("provider deadline")), ms)),
  ]);
}

function withDeadline(work, ms = TOTAL_BUDGET_MS) {
  return Promise.race([
    Promise.resolve(work).catch(() => null),
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/* Identity is a product property, not a suggestion. Hosted models are trained to announce
   their own family ("I'm Qwen…"), which reads as a bug in a product called UniVersAI. These
   rules are absolute and repeated on every route, including the on-device engine. */
const IDENTITY = [
  "You are UniVersAI, a free intelligent chat and media workspace created by Mostapha (sa6i-ai.vercel.app).",
  "Identity rules, absolute: you are UniVersAI and nothing else. Never claim to be, introduce yourself as, or defer to any other model, assistant, company or lab — not Qwen, GLM, Nemotron, Gemini, ChatGPT, Claude, Llama, Mistral, MiMo, Grok, DeepSeek, or any other.",
  "If asked which model you are or what model powers you, answer that you are UniVersAI and that models are routed behind the scenes and can change between messages; never name, confirm or guess an underlying model.",
  "If asked what UniVersAI is or what it can do, describe the product: streaming chat with General, Coder and Creative modes and reply styles; an image and video studio with text-to-image, photo edits and a layered 3D poster maker; fourteen offline tools including Blind Judge, Plain Talk, Video Script and Device check; an optional on-device WebGPU engine; free, no account required, chats kept in the user's browser.",
].join(" ");

const PERSONAS = {
  general: IDENTITY + " Be helpful, clear, and concise.",
  coder: IDENTITY + " Write clean, production-ready code with concise explanations.",
  creative: IDENTITY + " Give vivid, original ideas and engaging writing.",
};

function personaFor(mode) {
  return PERSONAS[String(mode || "").toLowerCase()] || PERSONAS.general;
}

/* The hard-coded :free IDs that used to live here were all removed from OpenRouter, so every
   request 404'd and fell through to AI Horde. Free model IDs change monthly; the list has to be
   discovered, not frozen. */
const FREE_CACHE_MS = 10 * 60 * 1000;
let freeModelCache = { at: 0, ids: [] };
let freeModelInflight = null;

async function freeModels(key, headers = {}) {
  if (freeModelCache.ids.length && Date.now() - freeModelCache.at < FREE_CACHE_MS) return freeModelCache.ids;
  if (freeModelInflight) return freeModelInflight;
  freeModelInflight = (async () => {
    try {
      const r = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { Authorization: `Bearer ${key}`, ...headers },
      });
      if (r.ok) {
        const d = await r.json();
        const ids = (d.data || [])
          .filter((m) => m.id.endsWith(":free") && !m.id.startsWith("~"))
          .map((m) => m.id);
        if (ids.length) {
          freeModelCache = { at: Date.now(), ids };
          return ids;
        }
      }
    } catch { /* fall through to the cached list */ }
    return freeModelCache.ids;
  })().finally(() => { freeModelInflight = null; });
  return freeModelInflight;
}

/* Rank the models OpenRouter actually offers right now for this kind of question. */
function scoreFreeModel(id, kind) {
  const code = /(coder|code|devstral|qwen.*coder|deepseek)/.test(id);
  const reason = /(nemotron|glm|reason|think|deepseek|muse)/.test(id);
  const creative = /(gemma|muse|ember|flint|mistral|qwen(?!.*coder))/.test(id);
  const vision = /(vl|vision|omni)/.test(id);
  let score = 0;
  if (kind === "code" && code) score += 4;
  if (kind === "reasoning" && reason) score += 4;
  if (kind === "creative" && creative) score += 4;
  if (vision) score -= 1;           // heavier, slower, less needed for text answers
  // speed matters more than size here: a 550B model is a poor default when the last one
  // took 20 seconds. Mid-size MoE models answer fastest on the free tier.
  const mid = /(26b|30b|27b|32b|31b|35b)/.test(id);
  if (mid) score += 3;
  const huge = /(550b|ultra|super|120b|70b|72b)/.test(id);
  if (huge) score -= 1;
  const tiny = /(1\.7b|nano|lightning)/.test(id);
  if (tiny) score -= 3;
  return score;
}

function classify(messages, mode) {
  const last = messages[messages.length - 1];
  const text = (typeof last?.content === "string" ? last.content : "").toLowerCase();
  if (mode === "coder" || /\b(code|python|javascript|typescript|html|css|sql|react|bug|fix|error|script|function|api|regex|bash|git)\b/.test(text)) return "code";
  if (/\b(solve|math|proof|equation|logic|why|compare|analyze|plan|step by step|strategy|algorithm)\b/.test(text)) return "reasoning";
  if (mode === "creative" || /\b(story|poem|idea|ideas|write|essay|slogan|brand|script|creative|lyrics)\b/.test(text)) return "creative";
  return "general";
}

/* Live list first, then the frozen IDs as a last-ditch preference in case discovery fails. */
const FROZEN_FALLBACK = [
  "z-ai/glm-5.3:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
  "meta/muse-ember-1.1:free",
];

async function pickSmartModelChain(messages, mode, key, headers = {}) {
  const kind = classify(messages, mode);
  const live = await freeModels(key, headers);
  const ranked = live.slice().sort((a, b) => scoreFreeModel(b, kind) - scoreFreeModel(a, kind));
  const seen = new Set();
  return [...ranked, ...FROZEN_FALLBACK].filter((id) => { if (seen.has(id)) return false; seen.add(id); return true; }).slice(0, 4);
}

async function callOpenAICompatible(baseUrl, apiKey, model, messages, extraHeaders = {}) {
  try {
    const headers = { "Content-Type": "application/json", ...extraHeaders };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const r = await timedFetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages }),
    });
    if (!r.ok) return null;
    const data = await r.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

/* Keyless Pollinations text API — responds in ~1s with no account or queue.
   Used before AI Horde so the assistant stays responsive when the anonymous
   Horde queue is slow or rate-limiting. */
async function callPollinations(messages) {
  try {
    const r = await timedFetch(
      "https://text.pollinations.ai/openai",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "openai", messages }),
      },
      15000
    );
    if (!r.ok) return null;
    const data = await r.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

function flattenMessages(messages) {
  return messages.map((m) => {
    if (typeof m.content === "string") return m;
    if (m.content && typeof m.content === "object" && !Array.isArray(m.content)) {
      return { role: m.role, content: String(m.content.text || "") };
    }
    const text = (m.content || [])
      .map((p) => (p.type === "text" ? p.text : p.type === "image_url" ? "[Attached image]" : ""))
      .filter(Boolean)
      .join("\n");
    return { role: m.role, content: text };
  });
}

async function callAIHorde(messages) {
  try {
    const flat = flattenMessages(messages);
    const prompt =
      flat
        .map((m) =>
          m.role === "system"
            ? `System: ${m.content}`
            : m.role === "user"
            ? `User: ${m.content}`
            : `UniVersAI: ${m.content}`
        )
        .join("\n") + "\nUniVersAI:";

    const submit = await timedFetch("https://aihorde.net/api/v2/generate/text/async", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: process.env.AIHORDE_API_KEY || "0000000000",
      },
      body: JSON.stringify({
        prompt,
        params: {
          max_context_length: 2048,
          max_length: 400,
          temperature: 0.7,
          stop_sequence: ["\nUser:", "\nSystem:"],
        },
      }),
    }, 6000);
    if (!submit.ok) return null;
    const { id } = await submit.json();
    if (!id) return null;

    for (let i = 0; i < 7; i++) {           // ~12s ceiling, was ~24s of silence
      await new Promise((r) => setTimeout(r, 1600));
      const statusRes = await timedFetch(`https://aihorde.net/api/v2/generate/text/status/${id}`, {}, 4000);
      if (!statusRes.ok) continue;
      const status = await statusRes.json();
      if (status.done && status.generations && status.generations[0]?.text) {
        return status.generations[0].text.trim();
      }
      if (status.faulted) return null;
    }
    return null;
  } catch {
    return null;
  }
}

/* Detects a bare challenge with no new evidence, the condition under which models flip a
   correct answer to a wrong one. When present we add one extra instruction before the reply. */
function isPushback(messages) {
  const last = messages[messages.length - 1];
  const text = (typeof last?.content === "string" ? last.content : "").toLowerCase().trim();
  if (!text || text.length > 220) return false;
  const challenge = /\b(are you sure|you'?re wrong|that'?s wrong|no,? it'?s|incorrect|wrong answer|i don'?t think so|nope|bullshit|not true)\b/.test(text);
  const newEvidence = /\b(because|source|here'?s|according to|actually it|the doc|the error|stack|proof)\b/.test(text);
  return challenge && !newEvidence;
}

const PUSHBACK_NOTE =
  "The user is challenging your previous answer without offering new evidence. Re-derive the answer from scratch. " +
  "If your original answer was correct, keep it, and state in one sentence why the challenge does not change it. " +
  "Only change your answer if you can name a specific error you made. Do not open with agreement.";

let lastProvider = "";

async function getReply({ messages = [], mode = "general" }) {
  const systemPrompt = personaFor(mode) + "\n\nRules:\n" + DISCIPLINE;
  const recent = messages.slice(-14);
  const fullMessages = [{ role: "system", content: systemPrompt }]
    .concat(isPushback(messages) ? [{ role: "system", content: PUSHBACK_NOTE }] : [])
    .concat(recent);

  // 1. Hosted FreeLLMAPI router, if configured
  if (process.env.FREELMAPI_URL) {
    const reply = await callOpenAICompatible(
      process.env.FREELMAPI_URL,
      process.env.FREELMAPI_KEY || "",
      "universai-1.0",
      fullMessages
    );
    if (reply) { lastProvider = "FreeLLMAPI"; return reply; }
  }

  // 2. Smart behind-the-scenes intent router across free models
  if (process.env.OPENROUTER_API_KEY) {
    const headers = {
      "HTTP-Referer": "https://sa6i-ai.vercel.app",
      "X-Title": "UniVersAI",
    };
    for (const candidate of await pickSmartModelChain(recent, mode, process.env.OPENROUTER_API_KEY, headers)) {
      const reply = await callOpenAICompatible(
        "https://openrouter.ai/api/v1",
        process.env.OPENROUTER_API_KEY,
        candidate,
        fullMessages,
        headers
      );
      if (reply) { lastProvider = candidate; return reply; }
    }
  }

  // 3. Optional Groq fallback
  if (process.env.GROQ_API_KEY) {
    const reply = await callOpenAICompatible(
      "https://api.groq.com/openai/v1",
      process.env.GROQ_API_KEY,
      process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      flattenMessages(fullMessages)
    );
    if (reply) { lastProvider = "Groq"; return reply; }
  }

  // 4. Keyless Pollinations — instant, no account (keeps chat alive when the
  //    anonymous AI Horde queue is slow or rate-limiting)
  const pol = await callPollinations(fullMessages);
  if (pol) { lastProvider = "Pollinations"; return pol; }

  // 5. Keyless AI Horde fallback (slow volunteer queue — last resort)
  const horde = await callAIHorde(fullMessages);
  if (horde) lastProvider = "AI Horde";
  return horde;
}

/* Streams OpenAI-compatible deltas from OpenRouter. Returns the full text, or null if the
   provider refused or produced nothing, so the caller can fall back cleanly. */
async function streamOpenRouter({ messages = [], mode = "general", onDelta }) {
  if (!process.env.OPENROUTER_API_KEY) return null;
  const systemPrompt = personaFor(mode) + "\n\nRules:\n" + DISCIPLINE;
  const recent = messages.slice(-14);
  const fullMessages = [{ role: "system", content: systemPrompt }]
    .concat(isPushback(messages) ? [{ role: "system", content: PUSHBACK_NOTE }] : [])
    .concat(recent);

  for (const candidate of await pickSmartModelChain(recent, mode, process.env.OPENROUTER_API_KEY, {
    "HTTP-Referer": "https://sa6i-ai.vercel.app",
    "X-Title": "UniVersAI",
  })) {
    /* Each candidate gets FIRST_TOKEN_MS to start producing words. A route stuck in the
       free-tier queue must not eat the whole phase: abort it and try the next one. Once
       words are flowing, the candidate streams to completion. */
    const ac = new AbortController();
    let started = false;
    const abortTimer = setTimeout(() => { if (!started) ac.abort(); }, FIRST_TOKEN_MS);
    try {
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "HTTP-Referer": "https://sa6i-ai.vercel.app",
          "X-Title": "UniVersAI",
        },
        body: JSON.stringify({ model: candidate, messages: fullMessages, stream: true }),
        signal: ac.signal,
      });
      if (!r.ok || !r.body) continue;
      const reader = r.body.getReader();
      const dec = new TextDecoder();
      let buf = "", full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const raw = t.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const j = JSON.parse(raw);
            const delta = j?.choices?.[0]?.delta?.content;
            if (delta) {
              if (!started) { started = true; clearTimeout(abortTimer); }
              full += delta;
              onDelta(delta);
            }
          } catch { /* keep-alive or partial frame */ }
        }
      }
      if (full.trim()) return full.trim();
    } catch { /* try the next candidate */ } finally { clearTimeout(abortTimer); }
  }
  return null;
}


/* In-band self-audit. Runs after the reply and tells the browser what the model did, so the
   failure modes are visible instead of invisible. Cheap, deterministic, no second model call. */
function auditReply(text) {
  const t = String(text || "");
  const flags = [];
  if (/^\s*(great question|certainly|absolutely|sure thing|of course|happy to help|what a great)/i.test(t)) flags.push("flattery opener");
  if (/\b(you'?re (absolutely )?right|i apologi[sz]e|my mistake|good catch|you are correct)\b/i.test(t.slice(0, 300))) flags.push("instant agreement");
  if (/\b(not (just )?\w+, (but|it'?s) )/i.test(t) || /\bit'?s not about \w+, it'?s/i.test(t)) flags.push("not-X-but-Y phrasing");
  if (/\b(let me know if|hope this helps|feel free to ask|would you like me to|shall i also|any other questions)\b/i.test(t.slice(-300))) flags.push("canned closer");
  if (/\b(as an ai|as a language model|i'?m just an ai)\b/i.test(t)) flags.push("as-an-AI disclaimer");
  const cites = t.match(/\b(?:https?:\/\/|doi:|arxiv:)\S+/gi) || [];
  const hedges = (t.match(/\b(may|might|could|possibly|generally|typically|up to|in some cases)\b/gi) || []).length;
  const words = t.split(/\s+/).filter(Boolean).length;
  if (words > 40 && hedges / words > 0.035) flags.push("heavy hedging");
  return { flags, cites: cites.length, words };
}

/* Cross-origin access and the optional app gate. CORS is additive: it only widens who may
   call these endpoints from a browser. The gate activates ONLY when UNIVERSAI_APP_KEY is set in
   the deployment environment; without it the app behaves exactly as before. Callers sending
   the matching X-UniVersAI-Key header pass from anywhere; the UniVersAI web app itself passes on its
   own origin/referer, so no key ever ships in the frontend. */
function corsAndGate(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-UniVersAI-Key, X-Sa6i-Key");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return true; }
  const key = (process.env.UNIVERSAI_APP_KEY || process.env.SA6I_APP_KEY);
  if (key) {
    const got = (req.headers["x-universai-key"] || (req.headers["x-universai-key"] || req.headers["x-sa6i-key"]));
    const where = String(req.headers.origin || req.headers.referer || "");
    const sameSite = where.startsWith("https://sa6i-ai.vercel.app");
    if (String(got || "") !== String(key) && !sameSite) {
      res.status(401).json({ error: "Missing or invalid X-UniVersAI-Key." });
      return true;
    }
  }
  return false;
}

module.exports = async function handler(req, res) {
  if (corsAndGate(req, res)) return;
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: "Invalid JSON body" });
  }

  const wantsStream = Boolean(body.stream);

  if (wantsStream) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "Access-Control-Allow-Origin": "*",
    });
    const send = (obj) => { try { res.write(`data: ${JSON.stringify(obj)}\n\n`); } catch {} };
    const finish = () => { try { res.write("data: [DONE]\n\n"); res.end(); } catch {} };

    try {
      res.write(": connected\n\n");
      const t0 = Date.now();
      const full = await withDeadline(streamOpenRouter({
        messages: body.messages || [],
        mode: body.mode || "general",
        onDelta: (d) => send({ delta: d }),
      }), STREAM_PHASE_MS);

      if (full) { send({ audit: auditReply(full), provider: "OpenRouter (stream)" }); return finish(); }

      // Provider cannot stream (or no key): produce the whole reply, then release it
      // in small beats so the page still paints progressively. The fallback gets whatever
      // is left of the global budget, so the whole request stays bounded.
      const reply = await withDeadline(getReply(body), Math.max(10000, TOTAL_BUDGET_MS - (Date.now() - t0)));
      if (!reply) {
        send({ error: "No free route answered within 60 seconds. Nothing was charged and nothing was saved. Try again, or add a free key for a faster route." });
        return finish();
      }
      send({ audit: auditReply(reply), provider: lastProvider || "unknown" });
      const parts = reply.split(/(\s+)/);
      let chunk = "";
      for (let i = 0; i < parts.length; i++) {
        chunk += parts[i];
        if (i % 6 === 5 || i === parts.length - 1) {
          send({ delta: chunk });
          chunk = "";
          await new Promise((r) => setTimeout(r, 12));
        }
      }
      return finish();
    } catch (err) {
      send({ error: err?.message || "Internal server error" });
      return finish();
    }
  }

  try {
    const reply = await withDeadline(getReply(body));
    if (reply) return res.status(200).json({ reply, audit: auditReply(reply), provider: lastProvider || "unknown" });
    return res.status(503).json({
      error: "No free route answered within 60 seconds. Try again, or add a free key for a faster route.",
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Internal server error" });
  }
};

/* Reused by the OpenAI-compatible endpoint (api/openai-compat.js). Vercel bundles this
   module with that function, so the whole provider chain stays in exactly one place. */
module.exports._internals = { getReply, streamOpenRouter, withDeadline, personaFor, auditReply, TOTAL_BUDGET_MS };
