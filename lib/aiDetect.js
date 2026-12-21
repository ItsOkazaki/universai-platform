// AI-content detector ("deepfake" guard for student uploads).
// Scores how likely a text/file was produced by an AI assistant, using
// stylometric heuristics that work for Arabic and English: phrase fingerprints,
// sentence uniformity, burstiness, vocabulary richness and formulaic framing.
// Everything runs locally — nothing leaves the device.

const AI_PHRASES_AR = [
  "بالتأكيد", "من المهم أن", "من الجدير بالذكر", "يُجدر بالذكر", "في الختام", "خلاصة القول",
  "بالتأكيد!", "يسعدني", "لا تتردد", "إليك", "باختصار", "تعتبر من أهم", "يُعد من أهم",
  "من ناحية أخرى", "علاوة على ذلك", "كما يمكن القول", "يتوخى", "يسعى إلى", "من خلال",
  "إن هذا يعكس", "شاملة", "فعّالة", "متكاملة", "استباقية", "أُسس", "رؤية استراتيجية",
];
const AI_PHRASES_EN = [
  "in conclusion", "moreover", "furthermore", "it is important to note", "it's important to note",
  "in today's fast-paced", "in the ever-evolving", "delve", "tapestry", "landscape of",
  "plays a crucial role", "plays a pivotal role", "a testament to", "it is worth noting",
  "overall,", "additionally,", "in summary", "when it comes to", "not only", "but also",
  "seamlessly", "robust", "comprehensive", "leverage", "utilize", "showcasing", "underscores",
];
const HUMAN_MARKERS_AR = ["والله", "يعني", "بصراحة", "ما شاء الله", "واللهي", "هههه", "😂", "😂😂", "طيب", "والله غير"];
const HUMAN_MARKERS_EN = ["lol", "haha", "tbh", "gonna", "wanna", "kinda", "yeah", "btw", "idk", "imo"];

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

function sentencesOf(text) {
  return String(text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!؟?!])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);
}

export function analyzeText(text, fileName) {
  const raw = String(text || "");
  const signals = [];
  let score = 50; // neutral prior

  const sents = sentencesOf(raw);
  const words = raw.split(/\s+/).filter(Boolean);

  // Too little text to judge — stay cautious.
  if (words.length < 25) {
    return {
      score: 50,
      verdict: "mixed",
      signals: [{ label: "نص قصير جدًا للتحليل", detail: words.length + " كلمة" }],
      words: words.length,
    };
  }

  // 1) AI phrase fingerprints (AR + EN).
  const low = raw.toLowerCase();
  const hits = [];
  for (const p of AI_PHRASES_AR) if (raw.includes(p)) hits.push(p);
  for (const p of AI_PHRASES_EN) if (low.includes(p)) hits.push(p);
  const phraseDensity = hits.length / Math.max(1, words.length / 100);
  if (hits.length >= 3) {
    score += clamp(hits.length * 5, 0, 28);
    signals.push({ label: "عبارات نمطية شائعة في نصوص الذكاء الاصطناعي", detail: hits.slice(0, 6).join(" · ") });
  } else if (hits.length > 0) {
    score += hits.length * 3;
    signals.push({ label: "بعض العبارات النمطية", detail: hits.slice(0, 4).join(" · ") });
  }

  // 2) Sentence-length uniformity (AI text is suspiciously even).
  if (sents.length >= 4) {
    const lens = sents.map((s) => s.split(/\s+/).length);
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const std = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length);
    const cv = std / Math.max(1, mean); // coefficient of variation
    if (cv < 0.32) {
      score += 16;
      signals.push({ label: "طول الجمل متجانس بشكل غير طبيعي", detail: "تباين " + Math.round(cv * 100) + "%" });
    } else if (cv < 0.45) {
      score += 8;
      signals.push({ label: "تجانس ملحوظ في طول الجمل", detail: "تباين " + Math.round(cv * 100) + "%" });
    } else {
      score -= 12;
      signals.push({ label: "تنوّع طبيعي في طول الجمل", detail: "تباين " + Math.round(cv * 100) + "%" });
    }
  }

  // 3) Paragraph shape — uniform blocks are a generator tic.
  const paras = raw.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p.length > 30);
  if (paras.length >= 3) {
    const pl = paras.map((p) => p.split(/\s+/).length);
    const pmean = pl.reduce((a, b) => a + b, 0) / pl.length;
    const pstd = Math.sqrt(pl.reduce((a, b) => a + (b - pmean) ** 2, 0) / pl.length);
    if (pstd / Math.max(1, pmean) < 0.3) {
      score += 10;
      signals.push({ label: "فقرات متساوية الطول تقريبًا", detail: "" });
    }
  }

  // 4) Punctuation tics: em-dash overuse + semicolon chains.
  const em = (raw.match(/[—–]/g) || []).length;
  const semi = (raw.match(/;/g) || []).length;
  if (words.length > 60 && em / words.length > 0.006) {
    score += 9;
    signals.push({ label: "إفراط في الشرطات الطويلة (—)", detail: em + " مرة" });
  }
  if (semi >= 4 && semi / sents.length > 0.4) {
    score += 7;
    signals.push({ label: "سلاسل منقوطة متكررة", detail: semi + " ;" });
  }

  // 5) Vocabulary richness — generators repeat a narrow band of words.
  const uniq = new Set(words.map((w) => w.toLowerCase()));
  const ttr = uniq.size / words.length;
  if (words.length > 80 && ttr < 0.42) {
    score += 10;
    signals.push({ label: "تكرار مفرداتي مرتفع", detail: "تنوع " + Math.round(ttr * 100) + "%" });
  } else if (ttr > 0.62 && words.length > 120) {
    score -= 8;
    signals.push({ label: "ثراء مفرداتي طبيعي", detail: "تنوع " + Math.round(ttr * 100) + "%" });
  }

  // 6) Formulaic opening + closing.
  const first = (sents[0] || "").toLowerCase();
  const last = (sents[sents.length - 1] || "").toLowerCase();
  if (/^(بالتأكيد|إليك|في هذا|فيما يلي|here are|here's|in this|let's explore|this (text|article))/.test(first)) {
    score += 8;
    signals.push({ label: "افتتاحية نمطية", detail: (sents[0] || "").slice(0, 40) });
  }
  if (/(في الختام|خلاصة|إجمالًا|overall|in conclusion|in summary|final thoughts)/.test(last)) {
    score += 8;
    signals.push({ label: "خاتمة نمطية", detail: (sents[sents.length - 1] || "").slice(0, 40) });
  }

  // 7) Human markers pull the score down.
  let human = 0;
  for (const p of HUMAN_MARKERS_AR) if (raw.includes(p)) human++;
  for (const p of HUMAN_MARKERS_EN) if (low.includes(p)) human++;
  if (human >= 2) {
    score -= 14;
    signals.push({ label: "تعبيرات شخصية/عامية", detail: human + " مؤشر" });
  }

  // 8) List-per-paragraph / bullet symmetry.
  const bullets = (raw.match(/(^|\n)\s*([-•*]|\d+[.)])\s+/g) || []).length;
  if (bullets >= 4 && bullets / Math.max(1, sents.length) > 0.35) {
    score += 8;
    signals.push({ label: "قوائم منظمة بشكل مفرط", detail: bullets + " عنصر" });
  }

  score = clamp(Math.round(score), 3, 97);
  const verdict = score >= 68 ? "ai" : score >= 42 ? "mixed" : "human";
  return { score, verdict, signals, words: words.length, fileName: fileName || null };
}

// Pull readable text out of an uploaded file. Text/code files are read as-is;
// binary formats (pdf/docx/pptx) fall back to printable-run extraction which
// is enough for the stylistic scorer.
export async function extractFileText(file) {
  const name = (file.name || "").toLowerCase();
  const textExt = /\.(txt|md|csv|json|js|jsx|ts|tsx|py|java|c|cpp|h|cs|php|html|css|sql|xml|yaml|yml|rtf)$/.test(name);
  const buf = await file.arrayBuffer();
  if (textExt) {
    try { return new TextDecoder("utf-8", { fatal: false }).decode(buf); } catch { return ""; }
  }
  const bytes = new Uint8Array(buf);
  let out = "";
  let run = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const printable = (b >= 0x20 && b < 0x7f) || b === 0x0a || b === 0x0d || (b >= 0x80);
    if (printable) {
      run += String.fromCharCode(b);
      if (run.length > 400000) break;
    } else {
      if (run.length >= 24) out += run.replace(/[\x00-\x1f]/g, " ") + "\n";
      run = "";
    }
  }
  if (run.length >= 24) out += run.replace(/[\x00-\x1f]/g, " ");
  // keep letter-heavy chunks (drops binary junk)
  const cleaned = out
    .split(/\n+/)
    .filter((l) => {
      const letters = (l.match(/[A-Za-z\u0600-\u06FF]/g) || []).length;
      return letters > l.length * 0.6 && letters > 12;
    })
    .join("\n");
  return cleaned || out.slice(0, 20000);
}
