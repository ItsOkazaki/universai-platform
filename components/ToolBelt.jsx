"use client";

// Native toolbelt — the full 16-tool suite (2 AI-powered) + media studio, running inside
// UniVersAI itself. Ported from the standalone assistant engine so every
// feature works natively; nothing links outside the project.

import { useEffect, useRef, useState } from "react";
import { useI18n, hasKey } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import UniVersLogo from "./UniVersLogo";
import GenStudio from "./GenStudio";
import Icon from "./Icon";
import {
  b64encodeText, b64decodeText, buildPlainTalk, buildScript, computeFit,
  downloadBlob, fitHtml, fitText, judgeText, mdHtml, qrMatrix, qrToCanvas, reportHtml, sha,
} from "../lib/toolkit";

export const TOOLS = [
  {
    id: "judge", name: "Blind Judge", sub: "How a real reader sees it", ico: '<circle cx="12" cy="12" r="3"/><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>',
    fields: [
      { k: "text", type: "textarea", label: "Paste what you wrote", ph: "A CV paragraph, a pitch, an abstract, a product listing." },
      { k: "who", type: "select", label: "Who is reading it", opts: [["recruiter", "A recruiter, 20 seconds"], ["editor", "A magazine editor"], ["investor", "An investor, first screen"], ["professor", "A reviewer, first pass"], ["customer", "A customer, checking a listing"]] },
    ],
    run: (v) => ({ titleKey: "out_standing", text: judgeText(v), copy: true }),
  },
  {
    id: "plain", name: "Plain Talk", sub: "Strip the hype from any text", ico: '<path d="M4 6h16M4 12h10M4 18h7"/>',
    fields: [{ k: "text", type: "textarea", label: "Paste an article, post, press release or pitch", ph: "Paste the whole thing. Longer is more useful." }],
    run: (v) => ({ titleKey: "out_decode", text: buildPlainTalk(v), copy: true }),
  },
  {
    id: "script", name: "Video Script", sub: "Short-form video script", ico: '<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',
    fields: [
      { k: "topic", type: "text", label: "Product or topic", ph: "e.g. a ceramic pan that never needs oil" },
      { k: "fmt", type: "select", label: "Format", opts: [["testimonial", "Testimonial — a customer talks"], ["unboxing", "Unboxing — first impression"], ["problem", "Problem, then fix"], ["founder", "Founder story"], ["beforeafter", "Before and after"], ["reaction", "Reaction to a claim"]] },
      { k: "dur", type: "select", label: "Length", opts: [["15", "15 seconds"], ["30", "30 seconds"], ["60", "60 seconds"]] },
      { k: "tone", type: "select", label: "Tone", opts: [["plain", "Plain"], ["warm", "Warm"], ["blunt", "Blunt"]] },
    ],
    run: (v) => ({ titleKey: "out_script", text: buildScript(v), copy: true }),
  },
  {
    id: "json", name: "JSON formatter", sub: "Pretty-print or minify JSON", ico: '<path d="M9 4H7v16h2M15 4h2v16h2"/>',
    fields: [{ k: "text", type: "textarea", label: "JSON", ph: '{"hello":"world"}' }, { k: "mode", type: "select", label: "Output", opts: [["pretty", "Pretty"], ["min", "Minified"], ["keys", "Sorted keys"]] }],
    run: (v) => {
      let o = JSON.parse(v.text);
      if (v.mode === "keys") {
        const sort = (x) => Array.isArray(x) ? x.map(sort) : (x && typeof x === "object" ? Object.keys(x).sort().reduce((a, k) => (a[k] = sort(x[k]), a), {}) : x);
        o = sort(o);
      }
      return { titleKey: "out_result", text: JSON.stringify(o, null, v.mode === "min" ? 0 : 2), copy: true, code: true };
    },
  },
  {
    id: "regex", name: "Regex tester", sub: "Match, count and list groups", ico: '<path d="M12 4v16M6 7l12 10M18 7 6 17"/>',
    fields: [{ k: "pattern", type: "text", label: "Pattern", ph: "\\b\\w+@\\w+\\.\\w+\\b" }, { k: "flags", type: "text", label: "Flags", ph: "gi" }, { k: "text", type: "textarea", label: "Test text", ph: "Paste text here" }],
    run: (v) => {
      const re = new RegExp(v.pattern, v.flags || "g");
      const all = v.text.match(re) || [];
      return { titleKey: "out_matches", titleN: all.length, text: all.length ? all.map((x, i) => (i + 1) + ". " + x).join("\n") : "No matches.", copy: true, code: true };
    },
  },
  {
    id: "qr", name: "QR code", sub: "Text or link to PNG", ico: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
    fields: [{ k: "text", type: "textarea", label: "Content", ph: "https://universai-platform.vercel.app" }],
    run: (v) => ({ canvas: qrToCanvas(qrMatrix(v.text || " ")), name: "qr-code.png" }),
  },
  {
    id: "hash", name: "Hash & base64", sub: "SHA-256, SHA-1, base64", ico: '<path d="M9 4 7 20M17 4l-2 16M5 9h14M4 15h14"/>',
    fields: [{ k: "text", type: "textarea", label: "Text", ph: "Type anything" }, { k: "algo", type: "select", label: "Algorithm", opts: [["sha256", "SHA-256"], ["sha1", "SHA-1"], ["b64", "Base64 encode"], ["b64d", "Base64 decode"]] }],
    run: async (v) => {
      if (v.algo === "b64") return { title: "Base64", text: b64encodeText(v.text), copy: true, code: true };
      if (v.algo === "b64d") return { title: "Decoded", text: b64decodeText(v.text), copy: true, code: true };
      return { title: v.algo.toUpperCase(), text: await sha(v.algo === "sha1" ? "SHA-1" : "SHA-256", v.text), copy: true, code: true };
    },
  },
  {
    id: "b64img", name: "Image to base64", sub: "Inline a picture into CSS/HTML", ico: '<path d="M4 5h16v14H4zM4 15l4-4 3 3 4-5 5 6"/>',
    fields: [{ k: "file", type: "file", label: "Image", accept: "image/*" }],
    run: async (v) => {
      if (!v.file) throw new Error("Choose an image first.");
      const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(v.file); });
      return { title: "Data URI (" + Math.round(b64.length / 1024) + " KB)", text: b64, copy: true, code: true };
    },
  },
  {
    id: "img2pdf", name: "Images to PDF", sub: "Several photos into one PDF", ico: '<path d="M8 3h8l4 4v14H4V3zM16 3v4h4M8 13h6M8 17h8"/>',
    fields: [{ k: "files", type: "files", label: "Images (in order)", accept: "image/*", multiple: true }],
    run: async (v) => {
      if (!v.files || !v.files.length) throw new Error("Choose at least one image.");
      const pages = [];
      for (const f of v.files) {
        const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        const cv = document.createElement("canvas");
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const cx = cv.getContext("2d");
        cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
        cx.drawImage(img, 0, 0);
        const jpg = atob(cv.toDataURL("image/jpeg", 0.9).split(",")[1]);
        pages.push({ jpg, w: cv.width, h: cv.height });
      }
      const enc = new TextEncoder();
      const chunks = []; let len = 0;
      const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; chunks.push(b); len += b.length; return len; };
      const offsets = [];
      push("%PDF-1.4\n");
      const n = pages.length;
      const objCount = 2 + n * 3;
      const kids = [];
      for (let i = 0; i < n; i++) kids.push((3 + i * 3) + " 0 R");
      offsets[1] = len; push("1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n");
      offsets[2] = len; push("2 0 obj<</Type/Pages/Count " + n + "/Kids[" + kids.join(" ") + "]>>endobj\n");
      for (let i = 0; i < n; i++) {
        const p = pages[i];
        const pObj = 3 + i * 3, cObj = 4 + i * 3, iObj = 5 + i * 3;
        offsets[pObj] = len;
        push(pObj + " 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + p.w + " " + p.h + "]/Resources<</XObject<</Im0 " + iObj + " 0 R>>>>/Contents " + cObj + " 0 R>>endobj\n");
        const stream = "q " + p.w + " 0 0 " + p.h + " 0 0 cm /Im0 Do Q";
        offsets[cObj] = len;
        push(cObj + " 0 obj<</Length " + stream.length + ">>stream\n" + stream + "\nendstream endobj\n");
        const bytes = new Uint8Array(p.jpg.length);
        for (let k = 0; k < p.jpg.length; k++) bytes[k] = p.jpg.charCodeAt(k);
        offsets[iObj] = len;
        push(iObj + " 0 obj<</Type/XObject/Subtype/Image/Width " + p.w + "/Height " + p.h + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + bytes.length + ">>stream\n");
        push(bytes);
        push("\nendstream endobj\n");
      }
      const xref = len;
      let x = "xref\n0 " + (objCount + 1) + "\n0000000000 65535 f \n";
      for (let i = 1; i <= objCount; i++) x += String(offsets[i] || 0).padStart(10, "0") + " 00000 n \n";
      x += "trailer<</Size " + (objCount + 1) + "/Root 1 0 R>>\nstartxref\n" + xref + "\n%%EOF\n";
      push(x);
      const blob = new Blob(chunks, { type: "application/pdf" });
      return { file: blob, name: "universai-images.pdf", note: n + " page(s), " + Math.round(blob.size / 1024) + " KB" };
    },
  },
  {
    id: "compress", name: "Compress image", sub: "Shrink a photo to WebP/JPEG", ico: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    fields: [{ k: "file", type: "file", label: "Image", accept: "image/*" }, { k: "q", type: "select", label: "Quality", opts: [["0.9", "High (0.9)"], ["0.75", "Balanced (0.75)"], ["0.5", "Small (0.5)"]] }, { k: "fmt", type: "select", label: "Format", opts: [["image/webp", "WebP"], ["image/jpeg", "JPEG"]] }],
    run: async (v) => {
      if (!v.file) throw new Error("Choose an image first.");
      const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(v.file); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const cv = document.createElement("canvas");
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const cx = cv.getContext("2d");
      if (v.fmt === "image/jpeg") { cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); }
      cx.drawImage(img, 0, 0);
      const blob = await new Promise((res) => cv.toBlob(res, v.fmt, parseFloat(v.q)));
      const saved = Math.max(0, Math.round((1 - blob.size / v.file.size) * 100));
      return { file: blob, name: "compressed." + (v.fmt === "image/webp" ? "webp" : "jpg"), note: Math.round(v.file.size / 1024) + " KB to " + Math.round(blob.size / 1024) + " KB (" + saved + "% smaller)" };
    },
  },
  {
    id: "exif", name: "Strip metadata", sub: "Re-save a photo with no EXIF", ico: '<path d="M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7l8-4z"/>',
    fields: [{ k: "file", type: "file", label: "Image", accept: "image/*" }],
    run: async (v) => {
      if (!v.file) throw new Error("Choose an image first.");
      const url = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(v.file); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const cv = document.createElement("canvas");
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      cv.getContext("2d").drawImage(img, 0, 0);
      const blob = await new Promise((res) => cv.toBlob(res, "image/png"));
      return { file: blob, name: "clean.png", note: "Pixels kept, EXIF/GPS/device data dropped." };
    },
  },
  {
    id: "csv", name: "CSV to JSON", sub: "Turn a sheet into records", ico: '<path d="M4 5h16v14H4zM4 10h16M4 15h16M10 5v14M15 5v14"/>',
    fields: [{ k: "text", type: "textarea", label: "CSV (first row = headers)", ph: "name,score\nAda,10\nLinus,9" }],
    run: (v) => {
      const rows = [];
      let row = [], cell = "", q = false;
      const t = v.text.replace(/\r/g, "");
      for (let i = 0; i < t.length; i++) {
        const ch = t[i];
        if (q) {
          if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') q = false;
          else cell += ch;
        } else if (ch === '"') q = true;
        else if (ch === ",") { row.push(cell); cell = ""; }
        else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
        else cell += ch;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      const head = rows.shift() || [];
      const out = rows.filter(r => r.some(c => c !== "")).map(r => head.reduce((a, h, i) => (a[h] = r[i] === undefined ? "" : r[i], a), {}));
      return { titleKey: "out_records", titleN: out.length, text: JSON.stringify(out, null, 2), copy: true, code: true };
    },
  },
  {
    id: "case", name: "Text toolkit", sub: "Case, count, slug, reverse", ico: '<path d="M6 7V5h12v2M12 5v14M9 19h6"/>',
    fields: [{ k: "text", type: "textarea", label: "Text", ph: "Paste text" }, { k: "op", type: "select", label: "Operation", opts: [["upper", "UPPER"], ["lower", "lower"], ["title", "Title Case"], ["slug", "url-slug"], ["rev", "Reverse"], ["count", "Word count"]] }],
    run: (v) => {
      const t = v.text;
      if (v.op === "count") {
        const words = t.trim() ? t.trim().split(/\s+/).length : 0;
        return { titleKey: "out_counts", text: "Words: " + words + "\nCharacters: " + t.length + "\nLines: " + (t ? t.split("\n").length : 0), copy: true };
      }
      const map = { upper: t.toUpperCase(), lower: t.toLowerCase(), title: t.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase()), slug: t.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), rev: [...t].reverse().join("") };
      return { titleKey: "out_result", text: map[v.op], copy: true, code: true };
    },
  },
  {
    id: "fit", name: "Device check", sub: "What AI runs on your device", ico: '<path d="M4 12h3l2-6 3 12 3-9 2 3h3"/>',
    fields: [{ k: "bench", type: "select", label: "Speed benchmark (uses your GPU for ~3 seconds)", opts: [["no", "Skip - fastest"], ["yes", "Run the GPU speed test"]] }],
    run: async (v) => {
      const f = await computeFit(v.bench === "yes");
      return { titleKey: "tn_fit", fit: f, text: fitText(f), copy: true };
    },
  },
  {
    id: "secreview",
    name: "Security Review",
    sub: "AI audit — OWASP-style findings",
    ico: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
    fields: [
      { k: "text", type: "textarea", label: "Paste code, config or an endpoint description", ph: "e.g. an Express route, a SQL query, an API config, a login form…" },
      { k: "focus", type: "select", label: "Focus", opts: [["all", "Full OWASP sweep"], ["api", "API, auth & sessions"], ["db", "SQL & data access"]] },
    ],
    ai: true,
    run: async (v, ctx) => {
      if (!v.text || v.text.trim().length < 30) throw new Error("Paste at least a couple of lines to review.");
      const out = await aiAsk(`You are a senior application security reviewer (OWASP-oriented). Audit ONLY the material below. Return a compact Markdown report with exactly these sections:
## Findings
One line per finding: "- [CRITICAL|HIGH|MEDIUM|LOW] title — where — why it matters". Only issues actually visible in the material.
## Evidence
Up to 3 short excerpts (max 3 lines each) showing the issue.
## Fixes
Numbered concrete remediations, code snippets where useful.
## Score
X/100 with one sentence of rationale.
Focus area: ${v.focus || "all"}.
Write the whole report in ${({ ar: "Arabic", en: "English", fr: "French" })[(ctx && ctx.lang) || "en"]}.
Material:
${v.text.trim()}`);
      return { titleKey: "out_security", text: out, copy: true };
    },
  },
  {
    id: "paper",
    name: "Thesis Review",
    sub: "Acceptance-style review of your draft",
    ico: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h4"/>',
    fields: [
      { k: "text", type: "textarea", label: "Paste a chapter, abstract or section of your draft", ph: "The more complete the passage, the sharper the review." },
      { k: "kind", type: "select", label: "Review for", opts: [["thesis", "Thesis / mémoire (encadreur)"], ["paper", "Conference paper"]] },
    ],
    ai: true,
    run: async (v, ctx) => {
      if (!v.text || v.text.trim().length < 80) throw new Error("Paste at least a paragraph of your draft to review.");
      const kind = v.kind === "paper" ? "a conference paper (acceptance probability mindset)" : "a university thesis reviewed by an encadreur";
      const out = await aiAsk(`You are a calibrated peer reviewer: assess SEPARATELY (1) scientific value — what becomes possible or understandable if the claims hold, and (2) credibility — whether the evidence, proofs or experiments support the claims, plus (3) novelty. Review the draft below as ${kind}. Return Markdown with exactly these sections:
## Verdict
- Readiness: X% (or a grade for a thesis) + one-line summary.
## Biggest weakness
The single revision with the highest payoff.
## Strengths
Top 3, each with a short justification.
## Weaknesses
Ranked, each quoting the draft (short quote) as evidence.
## Revision plan
Numbered steps ordered by impact.
Rules: quote the draft when criticizing; be specific; no generic advice; if a passage is unclear, say exactly what is missing.
Write the whole review in ${({ ar: "Arabic", en: "English", fr: "French" })[(ctx && ctx.lang) || "en"]}.
Draft:
${v.text.trim()}`);
      return { titleKey: "out_thesis", text: out, copy: true };
    },
  },
];

async function aiAskOnce(prompt, onDelta) {
  const { data: sd } = await supabase.auth.getSession();
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + (sd.session?.access_token || "") },
    body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }),
  });
  if (!res.ok || !res.body) throw new Error("AI engine offline");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let acc = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    const lines = dec.decode(value, { stream: true }).split("\n").filter((l) => l.startsWith("data: "));
    for (const l of lines) {
      try {
        const j = JSON.parse(l.slice(5));
        if (j.error) throw new Error(String(j.error).slice(0, 220));
        if (j.type === "done") { if (!acc.trim()) throw new Error("The engine returned an empty response — try again."); return acc; }
        if (j.delta) { acc += j.delta; if (onDelta) onDelta(acc); }
      } catch (e) { if (e && e.message && !e.message.includes("JSON")) throw e; }
    }
  }
  if (!acc.trim()) throw new Error("The engine returned an empty response — try again.");
  return acc;
}
async function aiAsk(prompt, onDelta) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try { return await aiAskOnce(prompt, onDelta); }
    catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 1200 * (attempt + 1))); }
  }
  throw lastErr || new Error("AI engine failed");
}

function Field({ f, val, set, tid, tx }) {
  const ph = tx ? tx("tp_" + tid + "_" + f.k, f.ph) : f.ph;
  if (f.type === "textarea") return <textarea value={val || ""} placeholder={ph} onChange={(e) => set(e.target.value)} rows={5} />;
  if (f.type === "select") return (
    <select value={val ?? (f.opts[0] || [])[0] ?? ""} onChange={(e) => set(e.target.value)}>
      {f.opts.map(([v, l]) => <option key={v} value={v}>{tx ? tx("to_" + tid + "_" + f.k + "_" + String(v).replace(/[^a-zA-Z0-9]+/g, "_"), l) : l}</option>)}
    </select>
  );
  if (f.type === "file") return <input type="file" accept={f.accept} onChange={(e) => set(e.target.files[0] || null)} />;
  if (f.type === "files") return <input type="file" accept={f.accept} multiple onChange={(e) => set([...e.target.files])} />;
  return <input value={val || ""} placeholder={ph} onChange={(e) => set(e.target.value)} />;
}

export default function ToolBelt() {
  const { t, lang } = useI18n();
  const tx = (k, fb) => (hasKey(k) ? t(k) : fb);
  // localized labels for the device-check report
  const fxL = {
    platform: tx("fx_platform", "Platform"), cpu: tx("fx_cpu", "CPU cores"), mem: tx("fx_mem", "Memory"),
    webgpu: tx("fx_webgpu", "WebGPU"), gpu: tx("fx_gpu", "Graphics"), model: tx("fx_model", "Model"),
    need: tx("fx_need", "Needs"), speed: tx("fx_speed", "Est. speed"), fits: tx("fx_fits", "Fits"),
    tight: tx("fx_tight", "Tight"), heavy: tx("fx_heavy", "Too heavy"), ready: tx("fx_ready", "Ready"),
    adapterFailed: tx("fx_adapter_failed", "Adapter failed"), noWebgpu: tx("fx_no_webgpu", "Not available"),
    verdict: tx("fx_verdict", "Verdict"), hint: tx("fx_hint", ""), note: tx("fx_note", ""),
    gflops: tx("fx_gflops", "GFLOPS"), cores: tx("fx_cores", "cores"), tierword: tx("fx_tierword", "tier"),
    tier: { basic: tx("fx_tier_basic", "basic"), mid: tx("fx_tier_mid", "mid"), high: tx("fx_tier_high", "high") },
    measured: tx("fx_measured", ""), benchSkip: tx("fx_bench_skip", ""),
  };
  const [tab, setTab] = useState("tools");
  const [active, setActive] = useState(null);
  const [vals, setVals] = useState({});
  const [out, setOut] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // image studio
  const [prompt, setPrompt] = useState("");
  const [imgUrl, setImgUrl] = useState("");
  const [imgBusy, setImgBusy] = useState(false);
  const [imgErr, setImgErr] = useState("");

  // video studio
  const [recState, setRecState] = useState("idle"); // idle | rec | done
  const [vidUrl, setVidUrl] = useState("");
  const [vidErr, setVidErr] = useState("");
  const recRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    const apply = () => {
      const h = location.hash || "";
      let m = h.match(/studio=(gen|image|video|tools)/);
      if (m) { setTab(m[1]); return; }
      m = h.match(/tool=([\w-]+)/);
      if (m) {
        setTab("tools");
        const tool = TOOLS.find((x) => x.id === m[1]);
        if (tool) { setActive(tool); setVals({}); setOut(null); setErr(""); }
      }
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  async function runTool() {
    if (!active) return;
    setBusy(true); setErr(""); setOut(null); setCopied(false);
    try {
      const res = await active.run(vals, { lang });
      setOut(res);
    } catch (x) {
      setErr(x.message || String(x));
    }
    setBusy(false);
  }

  function copyOut() {
    if (!out || !out.text) return;
    navigator.clipboard.writeText(out.text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1600); });
  }

  function genImage() {
    if (!prompt.trim()) return;
    setImgBusy(true); setImgErr(""); setImgUrl("");
    const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt.trim()) + "?width=1024&height=1024&nologo=true&seed=" + Math.floor(Math.random() * 1e6);
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => { setImgUrl(url); setImgBusy(false); };
    im.onerror = () => { setImgErr(t("tb_err")); setImgBusy(false); };
    im.src = url;
  }

  async function dlImage() {
    try {
      const r = await fetch(imgUrl);
      const b = await r.blob();
      downloadBlob(b, "universai-image.jpg");
    } catch {
      const a = document.createElement("a"); a.href = imgUrl; a.download = "universai-image.jpg"; a.target = "_blank"; a.click();
    }
  }

  function pickMime(list) {
    for (const m of list) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    return "";
  }

  async function startRec(src) {
    setVidErr(""); setVidUrl(""); setRecState("rec");
    chunksRef.current = [];
    try {
      const stream = src === "screen"
        ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
        : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      const mime = pickMime(["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]);
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4000000 } : undefined);
      recRef.current = rec;
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        setVidUrl(URL.createObjectURL(blob));
        setRecState("done");
      };
      rec.start();
    } catch (x) {
      setVidErr(x.message || String(x));
      setRecState("idle");
    }
  }

  function stopRec() {
    if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
    else setRecState("idle");
  }

  return (
    <div className="tb">
      <header className="tb-head">
        <UniVersLogo activeSegment="ai" size="nav" />
        <h1>{t("tb_title")}</h1>
        <p className="tb-sub">{t("tb_sub")}</p>
        <div className="tb-acts">
          <a className="tb-btn lime" href="/portal">◂ {t("nav_dashboard")}</a>
          <a className="tb-btn ghost" href="/ai">◂ {t("m_assistant")}</a>
          <a className="tb-btn ghost" href="/adaptive">◂ {t("nav_adaptive")}</a>
          <button className="tb-btn" onClick={() => window.open("/ai", "_blank")}>↗ {t("ai_open_tab")}</button>
        </div>
      </header>

      <nav className="tb-tabs">
        {[["gen", t("tb_studio_gen")], ["image", t("tb_studio_img")], ["video", t("tb_studio_vid")], ["tools", t("tb_studio_tools")]].map(([k, l]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); location.hash = "studio=" + k; }}>{l}</button>
        ))}
      </nav>

      {tab === "gen" && (
        <section className="tb-panel">
          <h2><Icon n="bolt" s={19} /> {t("tb_studio_gen")}</h2>
          <GenStudio t={t} />
        </section>
      )}

      {tab === "image" && (
        <section className="tb-panel">
          <h2><Icon n="image" s={19} /> {t("tb_studio_img")}</h2>
          <div className="tb-row">
            <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t("tb_gen_hint")} rows={3} />
            <button className="tb-btn lime" onClick={genImage} disabled={imgBusy || !prompt.trim()}>{imgBusy ? t("measuring").replace("…", "") + "…" : t("tb_gen")}</button>
          </div>
          {imgErr && <div className="tb-err">{imgErr}</div>}
          {imgUrl && (
            <div className="tb-img-out">
              <img src={imgUrl} alt={prompt} />
              <button className="tb-btn" onClick={dlImage}>↓ {t("tb_download")}</button>
            </div>
          )}
        </section>
      )}

      {tab === "video" && (
        <section className="tb-panel">
          <h2><Icon n="film" s={19} /> {t("tb_studio_vid")}</h2>
          <div className="tb-row">
            <button className="tb-btn" onClick={() => startRec("cam")} disabled={recState === "rec"}><Icon n="camera" s={14} /> {t("tb_cam")}</button>
            <button className="tb-btn" onClick={() => startRec("screen")} disabled={recState === "rec"}><Icon n="screen" s={14} /> {t("tb_screen")}</button>
            {recState === "rec" && <button className="tb-btn danger" onClick={stopRec}><Icon n="stop" s={14} /> {t("tb_stop")}</button>}
            {recState === "done" && vidUrl && <a className="tb-btn lime" href={vidUrl} download="universai-recording.webm">↓ {t("tb_download")}</a>}
          </div>
          {vidErr && <div className="tb-err">{vidErr}</div>}
          {vidUrl && <video className="tb-video" src={vidUrl} controls />}
        </section>
      )}

      {tab === "tools" && (
        <section className="tb-panel">
          {!active ? (
            <>
              <h2><Icon n="toolbox" s={19} /> {t("tb_studio_tools")}</h2>
              <div className="tb-grid">
                {TOOLS.map((tl) => (
                  <button key={tl.id} className="tb-card" data-tool={tl.id} onClick={() => { setActive(tl); setVals({}); setOut(null); setErr(""); location.hash = "tool=" + tl.id; }}>
                    <span className="ic"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: tl.ico }} /></span>
                    <b>{tx("tn_" + tl.id, tl.name)}</b>
                    <small>{tx("ts_" + tl.id, tl.sub)}</small>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <button className="tb-btn ghost" onClick={() => { setActive(null); location.hash = "studio=tools"; }}>◂ {t("tb_studio_tools")}</button>
              <h2>{tx("tn_" + active.id, active.name)}</h2>
              <div className="tb-form">
                {active.fields.map((f) => (
                  <label key={f.k} className="tb-fld">
                    <span>{tx("tf_" + active.id + "_" + f.k, f.label)}</span>
                    <Field f={f} tid={active.id} tx={tx} val={vals[f.k]} set={(v) => setVals((s) => ({ ...s, [f.k]: v }))} />
                  </label>
                ))}
              </div>
              <button className="tb-btn lime" onClick={runTool} disabled={busy}>{busy ? t("measuring") : t("tb_run")}</button>
              {err && <div className="tb-err">{err}</div>}
              {out && (
                <div className="tb-out">
                  <div className="tb-out-t">{out.titleKey ? t(out.titleKey).replace("{n}", out.titleN != null ? out.titleN : "") : out.title}{out.note ? <small> · {out.note}</small> : null}</div>
                  {out.fit && <div className="tb-fit" dangerouslySetInnerHTML={{ __html: fitHtml(out.fit, fxL) }} />}
                  {out.text && !out.fit && !out.html && (out.code
                    ? <pre dir="ltr" style={{ textAlign: "left" }}>{out.text}</pre>
                    : <div className="tb-rich" dir="auto" dangerouslySetInnerHTML={{ __html: out.text.trim().startsWith("#") || out.text.includes("\n## ") ? mdHtml(out.text) : reportHtml(out.text) }} />)}
                  {out.canvas && <img className="tb-qr" src={out.canvas.toDataURL("image/png")} alt="QR" />}
                  <div className="tb-row">
                    {out.copy && <button className="tb-btn" onClick={copyOut}>{copied ? <><Icon n="check" s={14} /> {t("tb_copied")}</> : <><Icon n="copy" s={14} /> {t("tb_copy")}</>}</button>}
                    {out.file && <button className="tb-btn lime" onClick={() => downloadBlob(out.file, out.name || "result.bin")}>↓ {t("tb_download")}</button>}
                    {out.canvas && <button className="tb-btn lime" onClick={() => out.canvas.toBlob((b) => b && downloadBlob(b, out.name || "qr.png"))}>↓ {t("tb_download")}</button>}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
