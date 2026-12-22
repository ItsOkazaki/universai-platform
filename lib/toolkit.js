// UniVersAI toolkit engine — ported from the standalone assistant (app.v7.js)
// so every tool runs natively inside the platform. Pure client-side utilities:
// hashing, base64, QR encoder, text analysis, PDF builder, image processing,
// device fit. No external services required.

export function esc(s) { return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

/* GPU name: turn raw WebGL strings (ANGLE (...)) into the real chip name */
export function prettyGpu(s) {
  if (!s) return s;
  let g = String(s);
  const angle = g.match(/^ANGLE\s*\((.*)\)$/i);
  if (angle) {
    const parts = angle[1].split(",").map((x) => x.trim()).filter(Boolean);
    const api = /^(Direct3D|OpenGL|Vulkan|Metal|D3D|WebGL|OpenCL)/i;
    const vendor = /^(Google|Intel|AMD|NVIDIA|Apple|Qualcomm|ARM|Microsoft|Mozilla|Google Inc\.?)$/i;
    const devRe = /Graphics|GPU|Radeon|GeForce|Adreno|Mali|Arc|SwiftShader|llvmpipe|UHD|Iris|Xe|Apple M|Subzero|Device|Renderer/i;
    let pick = parts.find((p) => devRe.test(p) && !/^\s*(Direct3D|OpenGL)/i.test(p));
    if (!pick) pick = parts.find((p) => !api.test(p) && !vendor.test(p));
    if (!pick) pick = parts.filter((p) => !vendor.test(p)).sort((a, b) => b.length - a.length)[0] || parts[0];
    // unwrap API-version wrappers: "Vulkan 1.3.0 (SwiftShader ...)" -> inner
    const m = pick.match(/^[A-Za-z]+\s+[\d.]+\s+\((.*)\)$/);
    if (m && devRe.test(m[1])) pick = m[1];
    g = pick;
  }
  g = g
    .replace(/\(0x[0-9A-Fa-f]+\)/g, "")
    .replace(/\bDirect3D.*$/i, "")
    .replace(/\b(OpenGL|Vulkan|Metal|D3D11|D3D12|EGL)\b.*$/i, "")
    .replace(/\/(PCIe|SSE2?|AVX2?|PCI\/AGP).*$/i, "")
    .replace(/\((?:TM|R)\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
  g = g.replace(/\b(R|TM)\b(?=\s)/g, "").replace(/\s+/g, " ").trim();
  // drop a stray unbalanced closing paren left by part-splitting
  if (g.endsWith(")") && (g.match(/\(/g) || []).length < (g.match(/\)/g) || []).length) g = g.replace(/\)$/, "");
  return g || s;
}

export function downloadBlob(blob, name) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    function dlText(text, name, type) { downloadBlob(new Blob([text], { type: type || "text/plain" }), name); }

export function toHex(buf) {
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
export async function sha(algo, text) {
      if (!(window.crypto && crypto.subtle)) throw new Error("Hashing needs https or localhost in this browser.");
      return toHex(await crypto.subtle.digest(algo, new TextEncoder().encode(text)));
    }

export function b64encodeText(t) { return btoa(String.fromCharCode(...new TextEncoder().encode(t))); }
export function b64decodeText(t) {
      const bin = atob(t.trim());
      const bytes = new Uint8Array([...bin].map((c) => c.charCodeAt(0)));
      return new TextDecoder().decode(bytes);
    }

    /* QR encoder: byte mode, EC level L, versions 1-10 (RS ECC + BCH format info). */
// ---- GF(256) ----
  const EXP = new Array(512), LOG = new Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const gmul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

export function rsPoly(n) {
    let poly = [1];
    for (let i = 0; i < n; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gmul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly;
  }
export function rsEcc(data, n) {
    const gen = rsPoly(n);
    const res = new Array(n).fill(0);
    for (const d of data) {
      const factor = d ^ res[0];
      res.shift();
      res.push(0);
      for (let i = 0; i < n; i++) res[i] ^= gmul(gen[i + 1], factor);
    }
    return res;
  }

  // ---- version table for EC level L (versions 1-10) ----
  const TABLE = {
    1:  { ecc: 7,  blocks: [19] },
    2:  { ecc: 10, blocks: [34] },
    3:  { ecc: 15, blocks: [55] },
    4:  { ecc: 20, blocks: [80] },
    5:  { ecc: 26, blocks: [108] },
    6:  { ecc: 18, blocks: [68, 68] },
    7:  { ecc: 20, blocks: [78, 78] },
    8:  { ecc: 24, blocks: [97, 97] },
    9:  { ecc: 30, blocks: [116, 116] },
    10: { ecc: 18, blocks: [68, 68, 69, 69] },
  };
  const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

export function bchFormat(data) {
    let d = data << 10;
    while (Math.floor(d.toString(2).length) - 11 >= 0) d ^= 0x537 << (Math.floor(d.toString(2).length) - 11);
    return ((data << 10) | d) ^ 0x5412;
  }
export function bchVersion(v) {
    let d = v << 12;
    while (Math.floor(d.toString(2).length) - 13 >= 0) d ^= 0x1f25 << (Math.floor(d.toString(2).length) - 13);
    return (v << 12) | d;
  }

export function qrMatrix(text) {
    const bytes = new TextEncoder().encode(text);
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const capBits = TABLE[v].blocks.reduce((a, b) => a + b, 0) * 8;
      const lenBits = v <= 9 ? 8 : 16;
      if (4 + lenBits + bytes.length * 8 <= capBits) { version = v; break; }
    }
    if (!version) throw new Error("Text is too long for this QR tool (max ~270 characters).");

    const t = TABLE[version];
    const capBits = t.blocks.reduce((a, b) => a + b, 0) * 8;
    const lenBits = version <= 9 ? 8 : 16;

    // bit stream
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    push(4, 4);
    push(bytes.length, lenBits);
    for (const b of bytes) push(b, 8);
    for (let i = 0; i < 4 && bits.length < capBits; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const dataWords = [];
    for (let i = 0; i < bits.length; i += 8) dataWords.push(parseInt(bits.slice(i, i + 8).join(""), 2));
    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (dataWords.length < capBits / 8) dataWords.push(padBytes[pi++ % 2]);

    // split into blocks, compute ECC
    const blocks = [];
    let off = 0;
    for (const len of t.blocks) {
      const d = dataWords.slice(off, off + len);
      off += len;
      blocks.push({ d, e: rsEcc(d, t.ecc) });
    }
    const maxD = Math.max(...t.blocks), maxE = t.ecc;
    const final = [];
    for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) final.push(b.d[i]);
    for (let i = 0; i < maxE; i++) for (const b of blocks) final.push(b.e[i]);

    const size = 17 + version * 4;
    const m = Array.from({ length: size }, () => new Array(size).fill(null));

    // finder + separator
    const finder = (r0, c0) => {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        m[r0 + r][c0 + c] = d <= 1 ? true : d === 2 ? false : true;
      }
    };
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    // separators
    for (let i = 0; i < 8; i++) {
      if (m[7][i] === null) m[7][i] = false;
      if (m[i][7] === null) m[i][7] = false;
      if (m[7][size - 1 - i] === null) m[7][size - 1 - i] = false;
      if (m[i][size - 8] === null) m[i][size - 8] = false;
      if (m[size - 8][i] === null) m[size - 8][i] = false;
      if (m[size - 1 - i][7] === null) m[size - 1 - i][7] = false;
    }
    // timing
    for (let i = 8; i < size - 8; i++) {
      m[6][i] = i % 2 === 0;
      m[i][6] = i % 2 === 0;
    }
    // alignment
    const al = ALIGN[version];
    for (const r0 of al) for (const c0 of al) {
      if ((r0 === 6 && c0 === 6) || (r0 === 6 && c0 === size - 7) || (r0 === size - 7 && c0 === 6)) continue;
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
        const d = Math.max(Math.abs(r), Math.abs(c));
        m[r0 + r][c0 + c] = d !== 1;
      }
    }
    // reserve format areas
    for (let i = 0; i < 9; i++) { if (m[8][i] === null) m[8][i] = false; if (m[i][8] === null) m[i][8] = false; }
    for (let i = 0; i < 8; i++) { if (m[8][size - 1 - i] === null) m[8][size - 1 - i] = false; if (m[size - 1 - i][8] === null) m[size - 1 - i][8] = false; }
    m[size - 8][8] = true;
    // version info
    if (version >= 7) {
      const vb = bchVersion(version);
      for (let i = 0; i < 18; i++) {
        const mod = ((vb >> i) & 1) === 1;
        m[Math.floor(i / 3)][i % 3 + size - 11] = mod;
        m[i % 3 + size - 11][Math.floor(i / 3)] = mod;
      }
    }

    // place data with mask 0
    const maskFn = (i, j) => (i + j) % 2 === 0;
    let idx = 0, up = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let k = 0; k < size; k++) {
        const row = up ? size - 1 - k : k;
        for (const c of [col, col - 1]) {
          if (m[row][c] !== null) continue;
          let bit = 0;
          if (idx < final.length * 8) {
            bit = (final[idx >> 3] >> (7 - (idx & 7))) & 1;
            idx++;
          }
          m[row][c] = (bit === 1) !== maskFn(row, c);
        }
      }
      up = !up;
    }

    // format info
    const fmt = bchFormat((0b01 << 3) | 0); // EC level L = 01, mask 0
    for (let i = 0; i < 15; i++) {
      const mod = ((fmt >> i) & 1) === 1;
      if (i < 6) m[i][8] = mod;
      else if (i < 8) m[i + 1][8] = mod;
      else m[size - 15 + i][8] = mod;
      if (i < 8) m[8][size - i - 1] = mod;
      else if (i < 9) m[8][15 - i - 1 + 1] = mod;
      else m[8][15 - i - 1] = mod;
    }
    m[size - 8][8] = true;

    return m.map(row => row.map(v => (v ? 1 : 0)));
  }

export function qrToCanvas(m) {
      const scale = 5, quiet = 4, n = m.length;
      const cv = document.createElement("canvas");
      cv.width = cv.height = (n + quiet * 2) * scale;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = "#000";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (m[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
      return cv;
    }


    /* ================= Video Script: short-form scripts, generated offline =====
       Borrows the structure of the free half of the AI-UGC guide (teardown →
       hook → beats → shot list) without VidLab, Apify or any paid API. Every
       line here is composed locally from pools, so it costs nothing to run. */
    const SCRIPT_HOOKS = {
      testimonial: [
        "I bought this thinking it was another gimmick.",
        "Three weeks in and I've stopped using the thing this replaced.",
        "Nobody asked me to film this. I just had to say it.",
        "I almost returned it. Then it clicked.",
        "My sister told me not to buy this. She was wrong."
      ],
      unboxing: [
        "This arrived and I have thoughts.",
        "Let's see if the box matches the reviews.",
        "It cost less than my lunch, so my hopes were low.",
        "First look, no cuts, no clean-up.",
        "I opened it on camera because I didn't trust the photos."
      ],
      problem: [
        "If this happens to you, stop scrolling.",
        "I wasted six months on the wrong fix.",
        "Everyone recommends the expensive option. It isn't the one that works.",
        "Here's the part nobody mentions.",
        "You don't need the whole kit. You need one thing."
      ],
      founder: [
        "I started this in a rented kitchen because nothing on the shelf worked.",
        "We made four hundred of these before we got one right.",
        "Everyone told me the market was full. They were right, and it didn't matter.",
        "The first version was genuinely bad. Here's what changed.",
        "I still answer every message myself."
      ],
      beforeafter: [
        "Same hands, thirty seconds apart.",
        "This is what two weeks actually looks like.",
        "Before, and I'm not exaggerating.",
        "I almost didn't post the first clip.",
        "You can see the exact point where it starts working."
      ],
      reaction: [
        "Stop scrolling, this review is unfair.",
        "This creator is being dishonest and here's the receipt.",
        "Everyone is repeating this comment. It's wrong.",
        "I tested this so you don't have to trust the video.",
        "The clip everyone shares leaves out the important part."
      ]
    };

    const SCRIPT_MID = {
      testimonial: [
        { t: "THE DOUBT", say: ["I've tried three of these. Two went in a drawer.", "The reviews looked paid, honestly.", "I expected it to feel cheap in the hand."],
          shot: ["Handheld selfie, eye level, bedroom light", "Wide of you at the desk, no tripod"] },
        { t: "THE MOMENT", say: ["Week two is when I noticed it had just... stopped being a problem.", "I did it out of habit one morning and realised I hadn't thought about it in days.", "It wasn't dramatic. It just quietly worked."],
          shot: ["Close-up of the product in use, no face", "Over-the-shoulder shot of the daily routine"] },
        { t: "THE HONEST CATCH", say: ["It's not fast. Nothing about it is fast.", "The instructions are bad, so here's what they should say.", "It costs more than the version that didn't work for me."],
          shot: ["Hold the box label to camera", "Cut to you shrugging, real face, no filter"] }
      ],
      unboxing: [
        { t: "FIRST CONTACT", say: ["Weight is the first surprise.", "This is heavier than the photos suggested.", "Everything is packed, nothing rattles."],
          shot: ["Top-down of hands opening the lid, room light only", "Close-up of the seal breaking"] },
        { t: "WHAT'S IN IT", say: ["Two things matter and the rest is filler.", "There's a card in here with something useful on it.", "No instructions to speak of."],
          shot: ["Lay every piece flat, one wide shot", "Pan across the contents at finger height"] },
        { t: "FIRST USE", say: ["Okay, first attempt, no editing.", "This is me actually using it, badly.", "Watch where it goes wrong."],
          shot: ["Continuous take of the first attempt, keep the mistakes", "Phone propped on a mug, hands in frame"] }
      ],
      problem: [
        { t: "THE REAL COST", say: ["It's not the money, it's the mornings.", "Every week this goes unfixed costs you an hour.", "The cheap fix cost me twice as much in the end."],
          shot: ["Talking head, sitting, phone on a stable surface", "Screen recording of the mess it makes"] },
        { t: "THE FIX", say: ["One thing, done once.", "This takes ninety seconds and then it's gone.", "Here's the whole method, no paid course attached."],
          shot: ["Slow demo of the actual step", "Hands-only close-up, cut before/after"] },
        { t: "PROOF", say: ["That's two weeks later, same spot.", "Nothing else changed. Not the routine, not the products.", "I did it twice and it held both times."],
          shot: ["Side-by-side stills on screen, no music", "Cut back to you, same seat, same light"] }
      ],
      founder: [
        { t: "THE REASON", say: ["I couldn't find one that didn't fall apart.", "The version I wanted didn't exist, so I made a bad one.", "I was the customer before I was the seller."],
          shot: ["You at a table, natural light, no script visible", "Wide shot of the workspace, lived-in"] },
        { t: "THE WORK", say: ["Version four is the one we shipped.", "We broke a lot of these learning what mattered.", "Every part was rebuilt at least twice."],
          shot: ["Hands assembling, sped up 2x", "Old prototypes lined up on a table"] },
        { t: "THE PROMISE", say: ["If it fails in a year, I want to hear about it.", "Nothing here is designed to be replaced in six months.", "Small runs, same people, same kitchen."],
          shot: ["Close-up of the part that matters", "You holding the finished item, direct to camera"] }
      ],
      beforeafter: [
        { t: "THE BEFORE", say: ["This is day one, no filter.", "I'm showing this because I nearly gave up here.", "Same light, same camera, same me."],
          shot: ["Static shot, phone on a stand, same framing as the after", "Close-up of the problem area"] },
        { t: "THE METHOD", say: ["One step, twice a day, that's it.", "No extra products. This is the whole routine.", "If you add anything else you're guessing."],
          shot: ["Timelapse of the routine, hands only", "Text overlay on plain background, no face"] },
        { t: "THE AFTER", say: ["Two weeks. No editing tricks.", "Same framing, same phone, day fourteen.", "It's not perfect and that's why I trust it."],
          shot: ["Match cut to the after, identical angle", "Side-by-side split screen, labelled day 1 / day 14"] }
      ],
      reaction: [
        { t: "THE CLAIM", say: ["They say it does this. It doesn't.", "The clip is cut right before the important part.", "Watch what happens after the edit point."],
          shot: ["Green screen over the clip you're reacting to", "Split screen: their video left, you right"] },
        { t: "THE TEST", say: ["So I did it myself, same conditions.", "I bought the exact one in the video.", "Three attempts, here's all of them."],
          shot: ["Screen recording of your own attempt", "Overhead of the test set-up"] },
        { t: "THE VERDICT", say: ["Not a scam. Just oversold.", "It works, but not the way the video says.", "Buy it for the real reason, not the advertised one."],
          shot: ["Back to camera, direct address", "Hold up the result next to the claim"] }
      ]
    };

    const SCRIPT_CTA = [
      "Link is in the caption. Look at the honest reviews, not mine.",
      "If you want the exact one, it's the second link. No discount code, I don't have one.",
      "Comment 'how' and I'll reply with the one detail that matters.",
      "Save this for when it happens to you.",
      "I'm not selling anything. Try it and tell me if I'm wrong."
    ];

    let scriptRoll = 0;
    function pick(arr, salt) { return arr[(scriptRoll + salt) % arr.length]; }


export function buildScript(v) {
      const topic = (v.topic || "").trim();
      if (!topic) throw new Error("Describe the product or topic first.");
      const fmt = v.fmt || "testimonial";
      const tone = v.tone || "plain";
      const dur = parseInt(v.dur || "30", 10);
      const beatCount = dur <= 15 ? 2 : dur <= 30 ? 3 : 4;
      const words = Math.round(dur * 2.6);
      const mids = SCRIPT_MID[fmt].slice(0, beatCount);

      // time budget: hook gets ~15%, CTA ~12%, the rest split
      const hookSec = Math.max(2, Math.round(dur * 0.15));
      const ctaSec = Math.max(2, Math.round(dur * 0.12));
      const midTotal = dur - hookSec - ctaSec;
      const each = Math.floor(midTotal / mids.length);
      let t = 0;
      const lines = [];
      const stamp = (a, b) => a + "–" + b + "s";

      lines.push("VIDEO SCRIPT · " + topic.toUpperCase());
      lines.push(fmt.toUpperCase() + " · " + dur + "s · " + tone + " tone · ~" + words + " spoken words");
      lines.push("");
      lines.push("HOOK  " + stamp(0, hookSec));
      lines.push('  Say: "' + pick(SCRIPT_HOOKS[fmt], 1) + '"');
      lines.push("  Shot: " + pick(SCRIPT_MID[fmt][0].shot, 2));
      lines.push("  On screen: 3–6 words, bottom third, no logo");
      t = hookSec;

      mids.forEach((b, i) => {
        const end = i === mids.length - 1 ? dur - ctaSec : t + each;
        lines.push("");
        lines.push(b.t + "  " + stamp(t, end));
        lines.push('  Say: "' + pick(b.say, i + 3) + '"');
        lines.push("  Shot: " + pick(b.shot, i + 1));
        if (i === 1) lines.push("  Audio: keep the room sound. Silence reads as a studio ad.");
        t = end;
      });

      lines.push("");
      lines.push("CLOSE  " + stamp(dur - ctaSec, dur));
      lines.push('  Say: "' + pick(SCRIPT_CTA, 4) + '"');
      lines.push("  Shot: same framing as the hook, so it feels like one take");
      lines.push("");
      lines.push("TONE NOTES (" + tone + ")");
      const tn = {
        plain: ["Short sentences. No adjectives doing the work.", "Say numbers out loud instead of 'loads' or 'way better'."],
        warm: ["Talk like you're explaining it to one friend, not an audience.", "Allow one pause. Don't fill it."],
        blunt: ["Lead with the flaw, then the fix.", "No softening words. Cut every 'just' and 'really'."]
      }[tone] || [];
      tn.forEach(x => lines.push("  - " + x));
      lines.push("");
      lines.push("CAPTION");
      lines.push("  " + topic + " — " + pick([
        "the honest version, no discount code attached",
        "what two weeks actually looked like",
        "three attempts, all of them shown",
        "the part the other videos cut out"
      ], 2));
      lines.push("");
      lines.push("HASHTAGS");
      const tags = topic.toLowerCase().replace(/[^a-z0-9\s]/g, "").split(/\s+/).filter(w => w.length > 3).slice(0, 3);
      lines.push("  " + (tags.length ? tags.map(x => "#" + x).join(" ") + " " : "") + "#universai #noads #honestreview");
      lines.push("");
      lines.push("Filmed as: vertical 9:16, phone, no tripod. Cut every silence. Burn the captions in.");
      scriptRoll++;
      return lines.join("\n");
    }



    /* ============ Judge: blind, peer-anchored, no number out of ten ============
       Calibrated-review lesson: asking a model to "rate this 1-10" fails because scales differ wildly
       between models and "this is my draft" cues trigger flattery. Their fix is to compare
       against real accepted peers and report standing instead of a score.
       Here the peers are yours: pick a known audience, and the text is ranked against what
       actually lands with them. No LLM call, so the judge cannot flatter you. */
    const JUDGES = {
      recruiter: { label: "A recruiter, 20 seconds per CV", wants: ["role or title in the first two lines", "numbers: years, size, impact", "what you did, not what the team did", "no objectives or hobbies sections"], hates: ["synergy", "passionate", "results-driven", "team player", "hard-working"] },
      editor: { label: "A magazine editor, slush pile", wants: ["a hook in the first sentence", "concrete nouns and one clear image", "a reason to keep reading past line one", "an ending that lands, not trails off"], hates: ["it was a dark and stormy night", "little did they know", "in today's fast-paced world", "at the end of the day"] }, // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
      investor: { label: "An investor, first screen", wants: ["what it is in one line", "the size of the problem in numbers", "why now", "how it makes money"], hates: ["revolutionary", "disrupting", "the Uber of", "we have no competition"] },
      professor: { label: "A reviewer, first pass", wants: ["the claim stated early", "the method in enough detail to judge", "evidence, not assertion", "limits acknowledged"], hates: ["novel paradigm", "significantly better", "state-of-the-art throughout"] },
      customer: { label: "A customer, checking the listing", wants: ["what it does in plain words", "what it costs and what is included", "what could go wrong", "how to get help"], hates: ["best-in-class", "seamless experience", "elevate your", "unlock the power"] }, // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
    };
export function judgeText(v) {
      const raw = (v.text || "").trim();
      if (!raw) throw new Error("Paste the text to judge.");
      const words = raw.split(/\s+/).filter(Boolean);
      if (words.length < 40) throw new Error("That is too short to judge. Paste at least a full paragraph.");
      const who = JUDGES[v.who] || JUDGES.recruiter;
      const lower = raw.toLowerCase();
      const sents = raw.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).filter(x => x.trim().length > 2);
      const first = sents[0] || "";
      const firstWords = first.split(/\s+/).length;
      const numbers = (raw.match(/\b\d[\d.,]*\s?(%|percent|x|k|m|billion|million|years?|months?|weeks?|days?|hours?)?\b/gi) || []).length;
      const passive = (raw.match(/\b(was|were|been|being|is|are)\s+\w+(ed|en)\b/gi) || []).length;
      const iCount = (raw.match(/\b(i|we|my|our)\b/gi) || []).length;
      const youCount = (raw.match(/\byou(r)?\b/gi) || []).length;
      const longSents = sents.filter(x => x.split(/\s+/).length > 28).length;
      const hits = who.hates.filter(w => lower.includes(w));
      const has = {
        "hook in the first two lines": firstWords > 0 && firstWords <= 22, // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
        "figures it can check": numbers >= 2,
        "an actor, not a passive sentence": passive <= Math.max(1, Math.round(sents.length * 0.25)),
        "direct address where it belongs": youCount + iCount >= 2, // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
        "sentences under 28 words": longSents <= Math.max(1, Math.round(sents.length * 0.2)),
      };
      const passed = Object.values(has).filter(Boolean).length;
      const pct = Math.round((passed / Object.keys(has).length) * 100);
      const verdict = hits.length >= 3 ? "Below the bar" : pct >= 80 ? "Above the bar" : pct >= 50 ? "Borderline" : "Below the bar";

      const L = [];
      L.push("JUDGE · " + who.label.toUpperCase());
      L.push(words.length + " words · " + sents.length + " sentences · " + numbers + " figures");
      L.push("");
      L.push("STANDING: " + verdict + "  (" + passed + " of " + Object.keys(has).length + " things this reader looks for)");
      L.push("");
      L.push("WHAT THIS READER LOOKS FOR");
      Object.entries(has).forEach(([k, ok]) => L.push("  " + (ok ? "✓" : "✗") + " " + k));
      L.push("");
      L.push("PHRASES THAT COST YOU");
      if (hits.length) hits.forEach(h => L.push('  - "' + h + '"'));
      else L.push("  None of the usual ones. Nothing here reads as filler.");
      L.push("");
      L.push("FIRST TWO LINES, AS THIS READER SEES THEM");
      L.push('  "' + (first.length > 170 ? first.slice(0, 170) + "…" : first) + '"');
      if (firstWords > 22) L.push("  That opening runs " + firstWords + " words. Cut it to the noun.");
      L.push("");
      L.push("WHAT TO FIX FIRST");
      const fixes = [];
      if (!has["hook in the first two lines"]) fixes.push("Rewrite the first sentence to name the thing, in under 20 words.");
      if (!has["figures it can check"]) fixes.push("Add two checkable numbers. Right now nothing can be verified.");
      if (!has["sentences under 28 words"]) fixes.push(longSents + " sentence(s) run past 28 words. Split them.");
      if (!has["an actor, not a passive sentence"]) fixes.push(passive + " passive constructions. Name who did it.");
      if (!has["direct address where it belongs"]) fixes.push("Say who this is for. Nobody is addressed by name.");
      if (hits.length) fixes.push('Remove: ' + hits.map(h => '"' + h + '"').join(", ") + ".");
      (fixes.length ? fixes : ["Nothing structural. Tighten wording if you want."]).slice(0, 4).forEach((f, i) => L.push("  " + (i + 1) + ". " + f));
      L.push("");
      L.push("No score out of ten on purpose. The same text scores differently in every model;");
      L.push("this judges it against what one named reader actually acts on.");
      return L.join("\n");
    }

    /* ============ Plain Talk: strip the packaging off any text ============
       From the idea behind dyz-plain-talk-decoder: separate what a text states
       from what it wants you to do, mark what is unsourced, and hand back the
       questions to ask. Implemented as deterministic text analysis, so it runs
       offline with no model call and no key. It flags, it does not verdict. */
    const PT_HYPE = ["revolutionary","cutting-edge","game-changing","game changing","world-class","seamless","innovative","leverage","disrupt","best-in-class","unlock","empower","next-generation","next gen","state-of-the-art","robust","holistic","synergy","effortless","groundbreaking","unparalleled","ultimate","must-have","guaranteed","risk-free","limited time","act now","exclusive","scientifically proven","clinically proven","miracle","secret","effortlessly","transform","supercharge","blazing","unleash","reimagine","paradigm","turnkey","frictionless","world beating","industry-leading","record-breaking","life-changing"]; // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
    const PT_HEDGE = ["may","might","could","possibly","up to","helps","supports","some","generally","typically","in some cases","studies suggest","reportedly","sources say","believed to","appears to","tends to","often","can be","designed to","aims to"];
    const PT_DIRECT = [["you should","orders you"],["you must","orders you"],["you need to","orders you"],["buy now","drives a purchase"],["sign up","collects a signup"],["subscribe","collects a signup"],["click here","drives a click"],["don't miss","creates urgency"],["limited","creates urgency"],["hurry","creates urgency"],["offer ends","creates urgency"],["download","drives an install"],["book a call","drives a sales call"],["contact us","drives a sales call"]];
    const PT_MISSING = [
      { k: "price", label: "No price or cost stated", re: /[$€£]\s?\d|\b\d+\s?(usd|eur|gbp|dollars|euros)\b|price|cost|pricing/i },
      { k: "date", label: "No date — you cannot tell how old this is", re: /\b(19|20)\d{2}\b|\b(january|february|march|april|may|june|july|august|september|october|november|december)\b|\btoday\b|\byesterday\b/i },
      { k: "who", label: "Nobody named as the source or author", re: /\b(by|author|founder|ceo|team|company|research(er)?s?|university|institute)\b/i },
      { k: "source", label: "No link or citation for the claims", re: /https?:\/\/|www\.|\bsource\b|\bstudy\b|\breport\b|\bdata\b/i },
      { k: "measure", label: "No numbers that could be checked", re: /\d/ },
      { k: "limits", label: "No downside, catch or excluded case mentioned", re: /\b(however|but|except|limited to|caveat|drawback|downside|not suitable|unless)\b/i },
      { k: "contact", label: "No way to reach whoever wrote it", re: /@|\.com|\.org|\.net|contact|email|phone/i },
    ];

    function ptSentences(t) {
      return t.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(x => x.length > 2);
    }
    function ptCount(lower, arr) {
      const hits = {};
      arr.forEach(w => {
        const re = new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "g");
        const n = (lower.match(re) || []).length;
        if (n) hits[w] = n;
      }); // unslop-anything-ignore buzzword-copy -- quoted examples this screening tool looks for, not marketing copy
      return hits;
    }

export function buildPlainTalk(v) {
      const raw = (v.text || "").trim();
      if (!raw) throw new Error("Paste the text you want decoded.");
      const words = raw.split(/\s+/).filter(Boolean);
      if (words.length < 25) throw new Error("That is too short to decode — paste at least a paragraph.");
      const lower = raw.toLowerCase();
      const sents = ptSentences(raw);
      const hype = ptCount(lower, PT_HYPE);
      const hedge = ptCount(lower, PT_HEDGE);
      const hypeN = Object.values(hype).reduce((a, b) => a + b, 0);
      const hedgeN = Object.values(hedge).reduce((a, b) => a + b, 0);
      const numbers = raw.match(/\b\d[\d.,]*\s?(%|percent|k|m|bn|billion|million|thousand|x|hours?|days?|weeks?|months?|years?)?\b/gi) || [];
      const claims = sents.filter(x => /\d/.test(x)).slice(0, 6);
      const directs = [];
      PT_DIRECT.forEach(([needle, what]) => { if (lower.includes(needle)) directs.push(needle + "  (" + what + ")"); });
      const missing = PT_MISSING.filter(m => !m.re.test(raw)).map(m => m.label);
      const density = Math.round((hypeN / Math.max(1, words.length)) * 1000) / 10;

      const ask = [];
      if (hypeN > 3) ask.push("Which of these claims comes with a number I could verify myself?");
      if (!/[$€£]\s?\d|price|cost/i.test(raw)) ask.push("What does it actually cost, all in, after the first year?");
      if (hedgeN > 2) ask.push("The text hedges more than it claims. Which of those statements would they still make without the qualifier?");
      if (!/\b(however|but|except|caveat|downside|unless)\b/i.test(raw)) ask.push("What's the case where this does not work — and who is that case?");
      if (!/https?:\/\/|www\.|\bsource\b|\bstudy\b/i.test(raw)) ask.push("Where is the source? If there is none, whose interest is being served?");
      if (directs.length) ask.push("What happens to me if I ignore the request this text is making?");
      if (ask.length < 3) ask.push("Who is this written for, and what did they leave out for me specifically?");

      const L = [];
      L.push("PLAIN TALK · DECODE");
      L.push(words.length + " words · " + sents.length + " sentences · " + numbers.length + " figures mentioned");
      L.push("");
      L.push("1. THE PACKAGING");
      L.push(hypeN === 0
        ? "  No hype words detected. That is unusual and worth noting."
        : "  " + hypeN + " hype word(s), density " + density + " per 100 words.");
      Object.entries(hype).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach(([w, n]) => L.push("    \"" + w + "\" x" + n));
      if (hedgeN) {
        L.push("  " + hedgeN + " hedge(s) — words that keep a claim unfalsifiable:");
        Object.entries(hedge).sort((a, b) => b[1] - a[1]).slice(0, 6).forEach(([w, n]) => L.push("    \"" + w + "\" x" + n));
      }
      L.push("");
      L.push("2. WHAT IT ACTUALLY STATES");
      if (claims.length) {
        claims.forEach((c, i) => L.push("  " + (i + 1) + ". " + (c.length > 190 ? c.slice(0, 190) + "…" : c)));
        L.push("  These are the only lines carrying something checkable. Everything else is framing.");
      } else {
        L.push("  No sentence contains a figure. Nothing here can be checked against reality.");
      }
      L.push("");
      L.push("3. WHAT IT WANTS FROM YOU");
      if (directs.length) directs.forEach(d => L.push("  - " + d));
      else L.push("  No direct request detected. Treat it as information, not a pitch.");
      L.push("");
      L.push("4. WHAT IS MISSING");
      if (missing.length) missing.forEach(m => L.push("  - " + m));
      else L.push("  Nothing obvious is missing. Run the questions below before trusting it anyway.");
      L.push("");
      L.push("5. QUESTIONS TO ASK");
      ask.slice(0, 4).forEach((q, i) => L.push("  " + (i + 1) + ". " + q));
      L.push("");
      L.push("Not a verdict. This only separates what is stated from what is implied.");
      return L.join("\n");
    }

    /* ================= Device check (device detection + model fit scoring) ================= */
    async function detectDevice() {
      const d = { cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, platform: "", gpu: null, webgpu: false, webgpuOk: false };
      try { d.platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "unknown"; } catch (e) {}
      try {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
        if (gl) {
          const dbg = gl.getExtension("WEBGL_debug_renderer_info");
          d.gpu = prettyGpu((dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || null);
        }
      } catch (e) {}
      d.webgpu = !!navigator.gpu;
      if (d.webgpu) {
        try {
          const a = await navigator.gpu.requestAdapter();
          if (a) {
            d.webgpuOk = true;
            d.gpu = (a.info && (a.info.description || a.info.architecture || a.info.vendor)) || d.gpu;
          }
        } catch (e) {}
      }
      return d;
    }
    function gpuClass(gpuStr) {
      const s = String(gpuStr || "").toLowerCase();
      if (!s) return 0;
      if (/rtx ?(40|50)|rx ?79|rx ?78|radeon vii|a100|h100|b200|apple m[3-9]( |$)/.test(s)) return 3;
      if (/rtx ?(20|30)|gtx 16|rx ?(67|68|76|77)|arc a7|apple m[12]( |$)/.test(s)) return 2;
      return 1;
    }
    async function benchGflops() {
      if (!navigator.gpu) return null;
      try {
        const adapter = await navigator.gpu.requestAdapter();
        if (!adapter) return null;
        const device = await adapter.requestDevice();
        const N = 256, IT = 30, size = N * N * 4;
        const mk = () => device.createBuffer({ size, usage: 0x80 | 0x8 });
        const a = mk(), b = mk(), c = mk();
        const mod = device.createShaderModule({ code: "@group(0) @binding(0) var<storage, read> A: array<f32>;\n@group(0) @binding(1) var<storage, read> B: array<f32>;\n@group(0) @binding(2) var<storage, read_write> C: array<f32>;\n@compute @workgroup_size(16, 16)\nfn main(@builtin(global_invocation_id) gid: vec3<u32>) {\n  if (gid.x >= " + N + "u || gid.y >= " + N + "u) { return; }\n  var sum: f32 = 0.0;\n  for (var k = 0u; k < " + N + "u; k = k + 1u) { sum = sum + A[gid.y * " + N + "u + k] * B[k * " + N + "u + gid.x]; }\n  C[gid.y * " + N + "u + gid.x] = sum;\n}" });
        const pipeline = device.createComputePipeline({ layout: "auto", compute: { module: mod, entryPoint: "main" } });
        const bind = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: a } }, { binding: 1, resource: { buffer: b } }, { binding: 2, resource: { buffer: c } }] });
        const fill = new Float32Array(N * N).fill(0.5);
        device.queue.writeBuffer(a, 0, fill); device.queue.writeBuffer(b, 0, fill);
        const t0 = performance.now();
        for (let i = 0; i < IT; i++) {
          const enc = device.createCommandEncoder();
          const pass = enc.beginComputePass();
          pass.setPipeline(pipeline); pass.setBindGroup(0, bind);
          pass.dispatchWorkgroups(N / 16, N / 16);
          pass.end();
          device.queue.submit([enc.finish()]);
        }
        await Promise.race([device.queue.onSubmittedWorkDone(), new Promise(r => setTimeout(r, 15000))]);
        const dt = (performance.now() - t0) / 1000;
        return Math.round(2 * N * N * N * IT / dt / 1e9);
      } catch (e) { return null; }
    }
export async function computeFit(withBench) {
      const d = await detectDevice();
      let gflops = null;
      if (withBench) gflops = await benchGflops();
      const ramBudget = (d.mem || 4) * 0.55;
      const gpuAllow = [2, 3.5, 7, 12][gpuClass(d.gpu)];
      const usable = Math.max(ramBudget, d.webgpuOk ? gpuAllow : 0);
      const gf = gflops || [300, 400, 1200, 3000][gpuClass(d.gpu)];
      const rows = [
        { name: "~1B (Q4)", need: 0.9, ex: "Llama 3.2 1B, SmolLM2, Qwen 1.5B" },
        { name: "~3B (Q4)", need: 2.2, ex: "Llama 3.2 3B, Gemma 2 2B, Qwen 3B" },
        { name: "~8B (Q4)", need: 5.0, ex: "Llama 3.1 8B, Qwen 7B, Gemma 2 9B" },
        { name: "~14B (Q4)", need: 9.0, ex: "Qwen 14B, Phi-4" },
        { name: "~30B (Q4)", need: 19.0, ex: "Qwen 32B, Mixtral class" },
      ];
      for (const r of rows) {
        r.fit = usable >= r.need * 1.15 ? "yes" : usable >= r.need * 0.85 ? "tight" : "no";
        r.spd = r.fit === "no" ? "-" : "~" + Math.max(1, Math.round(0.03 * gf / r.need)) + " tok/s";
      }
      let best = "none";
      for (const r of rows) if (r.fit !== "no") best = r.name;
      const verdict = !d.webgpuOk
        ? "Local models are out of reach on this browser. Cloud mode needs nothing - you are already using it."
        : "This device can run up to a " + best + " model in the browser. Cloud mode needs nothing - you are already using it.";
      return { d, rows, gflops, usable, verdict, withBench: !!withBench };
    }
export function fitText(f) {
      const d = f.d, L = [];
      L.push("DEVICE CHECK - what AI can run on this device");
      L.push("=========================================");
      L.push("Platform   " + d.platform);
      L.push("CPU cores  " + (d.cores || "unknown"));
      L.push("Memory     " + (d.mem ? d.mem + " GB (browser-reported)" : "not reported"));
      L.push("GPU        " + (d.gpu || "not reported"));
      L.push("WebGPU     " + (d.webgpuOk ? "yes" : d.webgpu ? "present, adapter failed" : "no"));
      L.push("");
      if (f.withBench) {
        L.push("BENCHMARK (GPU matmul, real numbers from this machine)");
        if (f.gflops) {
          const tier = f.gflops < 300 ? "basic" : f.gflops < 1500 ? "mid" : "high";
          L.push("  " + f.gflops + " GFLOPS (" + tier + " tier)");
        } else {
          L.push("  skipped - needs a working WebGPU adapter");
        }
        L.push("");
      }
      L.push("BROWSER MODELS (run locally, free forever, need WebGPU)");
      if (!d.webgpuOk) {
        L.push("  No WebGPU on this browser - local models cannot load here.");
        L.push("  Use Chrome/Edge 113+ or Safari 18+ for browser models.");
      }
      for (const r of f.rows) {
        L.push("  " + r.name.padEnd(10) + " needs ~" + r.need.toFixed(1) + " GB   fit: " + r.fit.padEnd(5) + " est: " + r.spd);
        L.push("             " + r.ex);
      }
      L.push("");
      L.push("CLOUD MODE (what this app actually uses)");
      L.push("  yes - answers come from free cloud models. Runs on any device.");
      L.push("");
      L.push("VERDICT");
      L.push("  " + f.verdict);
      L.push("");
      L.push("Estimates only. Real speed depends on driver, thermal state and");
      L.push("model. Run the benchmark for measured numbers from this machine.");
      return L.join("\n");
    }
export function fitHtml(f, L) {
      L = L || {};
      const g = (k, d) => L[k] || d;
      const d = f.d;
      const pill = { yes: ["ok", g("fits", "Fits")], tight: ["mid", g("tight", "Tight")], no: ["bad", g("heavy", "Too heavy")] };
      const cells = [
        [g("platform", "Platform"), d.platform || "unknown", false],
        [g("cpu", "CPU cores"), d.cores ? d.cores + " " + g("cores", "cores") : "unknown", false],
        [g("mem", "Memory"), d.mem ? d.mem + " GB" : "not reported", !d.mem],
        [g("webgpu", "WebGPU"), d.webgpuOk ? g("ready", "Ready") : d.webgpu ? g("adapterFailed", "Adapter failed") : g("noWebgpu", "Not available"), !d.webgpuOk],
      ];
      let h = '<div class="fx">';
      h += '<div class="fx-spec">';
      for (const [k, v, warn] of cells) h += '<div class="fx-cell' + (warn ? " warn" : "") + '"><span>' + esc(k) + '</span><b>' + esc(String(v)) + "</b></div>";
      h += '<div class="fx-cell wide' + (d.gpu ? "" : " warn") + '"><span>' + esc(g("gpu", "Graphics")) + '</span><b>' + esc(d.gpu || "not reported") + "</b></div>";
      h += "</div>";
      if (f.withBench) {
        if (f.gflops) {
          const tier = f.gflops < 300 ? "basic" : f.gflops < 1500 ? "mid" : "high";
          const tierLbl = (L.tier && L.tier[tier]) || tier;
          const pct = Math.min(100, Math.round(f.gflops / 4000 * 100));
          h += '<div class="fx-bench"><div class="fb-num">' + f.gflops + ' <small>' + esc(g("gflops", "GFLOPS")) + '</small></div><div class="fb-meta"><b>' + esc(tierLbl) + ' ' + esc(g("tierword", "tier")) + '</b><span>' + esc(g("measured", "measured on this machine, just now")) + '</span><div class="fx-meter"><i style="width:' + pct + '%"></i></div></div></div>';
        } else {
          h += '<div class="fx-bench skip"><span>' + esc(g("benchSkip", "Benchmark skipped — needs a working WebGPU adapter.")) + '</span></div>';
        }
      }
      h += '<div class="fx-tblwrap"><table class="fx-tbl"><thead><tr><th>' + esc(g("model", "Model")) + '</th><th>' + esc(g("need", "Needs")) + '</th><th>' + esc(g("speed", "Est. speed")) + '</th><th>' + esc(g("fits", "Fits")) + '</th></tr></thead><tbody>';
      for (const r of f.rows) {
        const [cls, lbl] = pill[r.fit];
        h += '<tr><td><b>' + esc(r.name) + "</b><small>" + esc(r.ex) + "</small></td>"
          + "<td>~" + r.need.toFixed(1) + " GB</td>"
          + "<td>" + (r.spd !== "-" ? esc(r.spd) : "—") + "</td>"
          + '<td><span class="fx-pill ' + cls + '">' + esc(lbl) + "</span></td></tr>";
      }
      h += "</tbody></table></div>";
      if (!d.webgpuOk) h += '<p class="fx-hint">' + esc(g("hint", "No WebGPU on this browser — local models cannot load here. Chrome/Edge 113+ or Safari 18+ enable them.")) + "</p>";
      h += '<div class="fx-verdict"><span>' + esc(g("verdict", "Verdict")) + '</span><p>' + esc(f.verdict) + "</p></div>";
      h += '<p class="fx-note">' + esc(g("note", "Estimates only — real speed depends on driver, thermal state and model. UniVersAI cloud mode runs on any device.")) + "</p>";
      h += "</div>";
      return h;
    }



/* ---------- tool output renderers ----------
   reportHtml: the deterministic text reports (judge / plain talk / video script).
   Keeps the exact plain-text copy output while showing it as a styled report. */
function inlineFmt(s) {
  return esc(s)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s"')]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}
export function reportHtml(src) {
  const lines = String(src).replace(/\r/g, "").split("\n");
  const out = [];
  let list = null, nonEmpty = 0;
  const flush = () => { if (list) { out.push("</" + list + ">"); list = null; } };
  const isSec = (t) => {
    if (!/[A-Z]/.test(t)) return false;
    if (/^[A-Z0-9][A-Z0-9 \t·/&'’()\-–—:.]*$/.test(t)) return true;               // ALL-CAPS line
    return /^[A-Z]{2,}/.test(t) && /\d/.test(t) && !/[a-z]{3,}/.test(t);          // "HOOK 0–4s" style
  };
  for (const raw of lines) {
    const t = raw.trim();
    if (!t) { flush(); continue; }
    nonEmpty++;
    if (nonEmpty === 1) { out.push('<div class="rp-title">' + inlineFmt(t) + "</div>"); continue; }
    if (nonEmpty === 2 && !isSec(t) && !/^(?:✓|✗)/.test(t)) { out.push('<div class="rp-sub">' + inlineFmt(t) + "</div>"); continue; }
    if (isSec(t)) { flush(); out.push('<div class="rp-sec">' + inlineFmt(t) + "</div>"); continue; }
    if (/^(?:✓|✗)/.test(t)) {
      flush();
      out.push('<div class="rp-check ' + (t[0] === "✓" ? "ok" : "no") + '">' + inlineFmt(t.replace(/^[✓✗]\s*/, "")) + "</div>");
      continue;
    }
    let m;
    if ((m = t.match(/^([A-Z][A-Z0-9 &/'\-]{2,}):\s*(.*)$/))) {
      flush();
      out.push('<p class="rp-kv"><b>' + esc(m[1]) + ":</b> " + inlineFmt(m[2]) + "</p>");
      continue;
    }
    if ((m = t.match(/^[-•]\s+(.*)$/))) {
      if (list !== "ul") { flush(); out.push('<ul class="rp-ul">'); list = "ul"; }
      out.push("<li>" + inlineFmt(m[1]) + "</li>");
      continue;
    }
    if ((m = t.match(/^\d+[.)]\s+(.*)$/))) {
      if (list !== "ol") { flush(); out.push('<ol class="rp-ol">'); list = "ol"; }
      out.push("<li>" + inlineFmt(m[1]) + "</li>");
      continue;
    }
    flush();
    if (/^\s{2,}\S/.test(raw)) out.push('<div class="rp-ind">' + inlineFmt(t) + "</div>");
    else out.push("<p>" + inlineFmt(t) + "</p>");
  }
  flush();
  return out.join("");
}
/* mdHtml: markdown returned by the AI tools (security / thesis review). */
export function mdHtml(src) {
  const lines = String(src).replace(/\r/g, "").split("\n");
  const out = [];
  let list = null, code = false;
  const flush = () => { if (list) { out.push("</" + list + ">"); list = null; } };
  for (const raw of lines) {
    if (/^```/.test(raw.trim())) { flush(); out.push(code ? "</pre>" : '<pre class="rp-code">'); code = !code; continue; }
    if (code) { out.push(esc(raw) + "\n"); continue; }
    const t = raw.trim();
    if (!t) { flush(); continue; }
    let m;
    if ((m = t.match(/^##+\s+(.*)$/))) { flush(); out.push('<div class="rp-sec">' + inlineFmt(m[1]) + "</div>"); }
    else if ((m = t.match(/^[-*]\s+(.*)$/))) { if (list !== "ul") { flush(); out.push('<ul class="rp-ul">'); list = "ul"; } out.push("<li>" + inlineFmt(m[1]) + "</li>"); }
    else if ((m = t.match(/^\d+[.)]\s+(.*)$/))) { if (list !== "ol") { flush(); out.push('<ol class="rp-ol">'); list = "ol"; } out.push("<li>" + inlineFmt(m[1]) + "</li>"); }
    else if ((m = t.match(/^>\s?(.*)$/))) { flush(); out.push('<div class="rp-quote">' + inlineFmt(m[1]) + "</div>"); }
    else { flush(); out.push("<p>" + inlineFmt(t) + "</p>"); }
  }
  flush();
  if (code) out.push("</pre>");
  return out.join("");
}
