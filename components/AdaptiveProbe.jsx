"use client";

// Adaptive Computing Framework — module 3. Measures the device (CPU, memory,
// graphics, battery, browser) in the browser and reports which AI model
// sizes it can run locally (4-bit quantised models, from Tiny to Ultra).
// Estimates only; nothing leaves the device.

import { useState } from "react";
import { useI18n } from "../lib/i18n";
import Icon from "./Icon";

// run   = WebLLM (in-browser) prebuilt model for tiers a browser can actually load
// ollama/gguf = install recipe targets for running the tier on the user's own machine
const TIERS = [
  { name: "Tiny · ~0.5B",  need: 1,  models: "Qwen3-0.6B · Llama 3.2 1B · SmolLM2",     useKey: "use0",
    run: { id: "SmolLM2-360M-Instruct-q4f16_1-MLC", label: "SmolLM2 360M", size: "≈0.3 GB" }, ollama: "qwen3:0.6b",  gguf: "SmolLM2-360M-Instruct" },
  { name: "Small · ~1.5B", need: 2,  models: "Qwen3-1.7B · Gemma 3 1B · Phi-4-mini",     useKey: "use1",
    run: { id: "SmolLM2-1.7B-Instruct-q4f16_1-MLC", label: "SmolLM2 1.7B", size: "≈1.1 GB" }, ollama: "qwen3:1.7b",  gguf: "SmolLM2-1.7B-Instruct" },
  { name: "Medium · ~3B",  need: 4,  models: "Llama 3.2 3B · Qwen3-4B · Gemma 3 4B",     useKey: "use2",
    run: { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", label: "Llama 3.2 3B", size: "≈2 GB" },  ollama: "qwen3:4b",    gguf: "Qwen3-4B" },
  { name: "Large · ~8B",   need: 8,  models: "Qwen3-8B · Llama 3.1 8B · Mistral 7B",     useKey: "use3",
    run: { id: "Llama-3.1-8B-Instruct-q4f16_1-MLC", label: "Llama 3.1 8B", size: "≈4.7 GB" }, ollama: "qwen3:8b",   gguf: "Qwen3-8B" },
  { name: "XL · ~14B",     need: 12, models: "Qwen3-14B · Phi-4 14B · Gemma 3 12B",      useKey: "use4",
    ollama: "qwen3:14b",  gguf: "Qwen3-14B" },
  { name: "XXL · ~32B",    need: 24, models: "Qwen3-32B · Gemma 3 27B",                  useKey: "use5",
    ollama: "qwen3:32b",  gguf: "Qwen3-32B" },
  { name: "Ultra · ~70B",  need: 48, models: "Llama 3.1 70B · Qwen2.5-72B",              useKey: "use6",
    ollama: "llama3.1:70b", gguf: "Llama-3.1-70B-Instruct" },
];

/* ---------- GPU name: turn raw WebGL strings into the real chip name ---------- */
function prettyGpu(s) {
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
  if (g.endsWith(")") && (g.match(/\(/g) || []).length < (g.match(/\)/g) || []).length) g = g.replace(/\)$/, "");
  return g || s;
}

/* ---------- VRAM: known discrete GPUs, shared for integrated ---------- */
function vramOf(name) {
  const n = String(name || "");
  if (/SwiftShader|llvmpipe|Software/i.test(n)) return { v: "0 GB", est: true };
  const table = [
    [/RTX\s*4090/i, 24], [/RTX\s*4080/i, 16], [/RTX\s*4070\s*Ti/i, 12], [/RTX\s*4070/i, 12],
    [/RTX\s*4060\s*Ti/i, 8], [/RTX\s*4060/i, 8], [/RTX\s*4050/i, 6],
    [/RTX\s*3090/i, 24], [/RTX\s*3080/i, 10], [/RTX\s*3070/i, 8], [/RTX\s*3060/i, 12], [/RTX\s*3050/i, 8],
    [/RTX\s*2080/i, 8], [/RTX\s*2070/i, 8], [/RTX\s*2060/i, 6],
    [/GTX\s*1660/i, 6], [/GTX\s*1650/i, 4], [/GTX\s*1080/i, 8], [/GTX\s*1070/i, 8],
    [/GTX\s*1060/i, 6], [/GTX\s*1050\s*Ti/i, 4], [/GTX\s*1050/i, 2], [/GTX\s*970/i, 4], [/GTX\s*960/i, 2],
    [/Titan/i, 24],
    [/RX\s*7900\s*XTX/i, 24], [/RX\s*7900\s*XT/i, 20], [/RX\s*7800\s*XT/i, 16], [/RX\s*7700\s*XT/i, 12], [/RX\s*7600/i, 8],
    [/RX\s*6950/i, 16], [/RX\s*6900/i, 16], [/RX\s*6800/i, 16], [/RX\s*6700\s*XT/i, 12], [/RX\s*6600/i, 8],
    [/RX\s*6500/i, 4], [/RX\s*580/i, 8], [/RX\s*570/i, 8], [/RX\s*560/i, 4], [/RX\s*5500/i, 8], [/RX\s*5300/i, 4],
    [/Arc\s*A770/i, 16], [/Arc\s*A750/i, 8], [/Arc\s*A580/i, 8], [/Arc\s*A380/i, 6],
  ];
  for (const [re, gb] of table) if (re.test(n)) return { v: gb + " GB", est: false };
  if (/Intel|HD\s*Graphics|UHD|Iris|Radeon\s*Vega|Radeon\s*Graphics|Apple|Mali|Adreno|PowerVR|Xe\s*Graphics/i.test(n))
    return { v: "Shared", est: true };
  return { v: "?", est: true };
}

function browserInfo() {
  const ua = navigator.userAgent;
  let b = "Unknown";
  if (/Edg\//.test(ua)) b = "Edge " + ((ua.match(/Edg\/(\d+)/) || [])[1] || "");
  else if (/OPR\//.test(ua)) b = "Opera " + ((ua.match(/OPR\/(\d+)/) || [])[1] || "");
  else if (/Firefox\//.test(ua)) b = "Firefox " + ((ua.match(/Firefox\/(\d+)/) || [])[1] || "");
  else if (/Chrome\//.test(ua)) b = "Chrome " + ((ua.match(/Chrome\/(\d+)/) || [])[1] || "");
  else if (/Safari\//.test(ua)) b = "Safari " + ((ua.match(/Version\/(\d+)/) || [])[1] || "");
  return b;
}

/* ---------- Recipe command block with copy button ---------- */
function Cmd({ text }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  return (
    <div className="ap-cmd">
      <pre>{text}</pre>
      <button
        className="cp"
        onClick={async () => {
          try { await navigator.clipboard.writeText(text); } catch {}
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }}
      >{done ? t("rec_copied") : t("rec_copy")}</button>
    </div>
  );
}

function Section({ ic, title, children, tone }) {
  return (
    <section className={"ap-card" + (tone ? " " + tone : "")}>
      <h3><span className="ap-ic" aria-hidden="true"><Icon n={ic} s={15} /></span>{title}</h3>
      <div className="ap-body">{children}</div>
    </section>
  );
}
function Row({ k, v, warn }) {
  return <div className={"ap-row" + (warn ? " warn" : "")}><span>{k}</span><b>{v}</b></div>;
}

export default function AdaptiveProbe() {
  const { t } = useI18n();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(null); // tier object whose recipe modal is open

  function startRun(ti) {
    try {
      localStorage.setItem("uv_local_model", JSON.stringify({ id: ti.run.id, label: ti.run.label, size: ti.run.size }));
    } catch {}
    location.href = "/ai";
  }

  async function measure() {
    setBusy(true);
    const cores = navigator.hardwareConcurrency || null;
    const ram = navigator.deviceMemory || null;

    let gpu = null, webgpu = false, software = false;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? "WebGL" : null);
      software = /SwiftShader|llvmpipe|Software/i.test(String(gpu || ""));
    } catch {}
    try { webgpu = !!navigator.gpu; } catch {}

    let storage = null;
    try {
      const est = await navigator.storage.estimate();
      if (est && est.quota) storage = Math.round(est.quota / 1e9) + " GB";
    } catch {}

    // Battery (Chromium only — others hide it on purpose)
    let bat = null;
    try {
      if (navigator.getBattery) {
        const b = await navigator.getBattery();
        bat = { level: Math.round(b.level * 100), charging: b.charging };
        b.addEventListener?.("levelchange", () => setD((x) => x && { ...x, bat: { ...x.bat, level: Math.round(b.level * 100) } }));
      }
    } catch {}

    const gpuName = prettyGpu(gpu) || t("no");
    const vram = vramOf(gpuName);
    const ramUsed = ram || (cores && cores >= 8 ? 8 : 4);
    const webgpuBoost = webgpu && !software ? 1 : 0;

    setD({
      cores: cores ? String(cores) : t("no"),
      ram: ram ? ram + " GiB" : ramUsed + " GiB*",
      gpu: gpuName,
      vram: vram.v,
      vramEst: vram.est,
      software,
      webgpu: webgpu ? t("yes") : t("no"),
      storage: storage || t("no"),
      browser: browserInfo(),
      secure: typeof window !== "undefined" ? window.isSecureContext : null,
      memHidden: !ram,
      bat,
      ramUsed,
      webgpuBoost,
      webgpuBool: webgpu,
    });
    setBusy(false);
  }

  function verdict(need) {
    const cap = d.ramUsed * (0.55 + 0.12 * d.webgpuBoost);
    if (need <= cap) return "ok";
    if (need <= d.ramUsed * 0.85) return "mid";
    return "bad";
  }

  const best = d ? TIERS.filter((ti) => verdict(ti.need) === "ok").slice(-1)[0] : null;

  return (
    <div className="uv-adp">
      <span className="uv-chip">{t("contrib3")}</span>
      <h1>{t("m_adaptive")}</h1>
      <p className="lead">{t("adv_hero_d")}</p>

      <button className="uv-cta" onClick={measure} disabled={busy}>
        {busy ? t("measuring") : d ? t("measure_again") : t("measure")}
      </button>

      {d && (
        <>
          <h2 className="adv-h">{t("adv_stats_h")}</h2>
          <div className="ap-grid">
            <Section ic="cpu" title={t("ap_device")}>
              <Row k={t("d_cpu")} v={d.cores + " " + t("ap_cores")} />
              <Row k={t("d_ram")} v={d.ram} warn={d.memHidden} />
              <Row k={t("d_store")} v={d.storage} />
            </Section>

            <Section ic="gpu" title={t("ap_graphics")} tone="gpu">
              <div className="ap-gpu">
                <b>{d.gpu}</b>
                <span className={"ap-vram" + (d.vramEst && d.vram !== "Shared" && d.vram !== "?" && d.vram !== "0 GB" ? " est" : "")}>
                  {t("ap_vram")}:{" "}
                  {d.vram === "Shared" || d.vram === "0 GB"
                    ? "≈" + Math.round(d.ramUsed / 2 * 10) / 10 + " GiB · " + t("ap_vram_shared")
                    : d.vram + (d.vramEst && d.vram !== "?" && !/^0 GB$/.test(d.vram) ? "*" : "")}
                </span>
              </div>
              <Row k={t("d_webgpu")} v={d.webgpu} warn={d.software} />
              {d.software && <p className="ap-warn"><Icon n="alert" s={13} className="icn-i" /> {t("ap_sw_render")}</p>}
            </Section>

            <Section ic="battery" title={t("ap_battery")}>
              {d.bat ? (
                <>
                  <div className="ap-bat">
                    <div className="ap-bat-bar"><i style={{ width: d.bat.level + "%" }} data-low={d.bat.level <= 20} /></div>
                    <b>{d.bat.level}%</b>
                    <span className={"ap-pill " + (d.bat.charging ? "ok" : "")}>
                      {d.bat.charging ? t("ap_plugged") : t("ap_on_bat")}
                    </span>
                  </div>
                  <ul className="ap-tips">
                    <li>{d.bat.charging ? t("ap_tip_ac") : t("ap_tip_bat")}</li>
                    <li>{t("ap_tip_saver")}</li>
                  </ul>
                </>
              ) : (
                <p className="ap-muted">{t("ap_no_bat")}</p>
              )}
            </Section>

            <Section ic="globe" title={t("ap_browser")}>
              <Row k={t("ap_browser")} v={d.browser} />
              <Row k={t("ap_hw_accel")} v={d.software ? t("ap_off") : t("ap_on")} warn={d.software} />
              <Row k={t("ap_secure")} v={d.secure ? t("yes") : t("no")} />
              <Row k={t("d_webgpu")} v={d.webgpu} />
              {d.memHidden && <p className="ap-warn"><Icon n="alert" s={13} className="icn-i" /> {t("ap_mem_hidden")}</p>}
            </Section>
          </div>

          <h2 className="adv-h">{t("fit_h")}</h2>
          <div className="ap-tblwrap">
            <table className="uv-table ap-tbl">
              <thead>
                <tr>
                  <th>{t("fit_tier")}</th>
                  <th>{t("fit_need")}</th>
                  <th>{t("fit_use")}</th>
                  <th>{t("fit_models")}</th>
                  <th>{t("fit_verdict")}</th>
                  <th>{t("fit_act")}</th>
                </tr>
              </thead>
              <tbody>
                {TIERS.map((ti) => {
                  const v = verdict(ti.need);
                  const isBest = best && ti.name === best.name;
                  const canRun = !!(ti.run && d.webgpuBool && !d.software && (v === "ok" || v === "mid"));
                  return (
                    <tr key={ti.name} className={isBest ? "best-row" : ""}>
                      <td><b>{ti.name}</b></td>
                      <td>{ti.need} GiB</td>
                      <td className="adv-use">{t(ti.useKey)}</td>
                      <td className="adv-models">{ti.models}</td>
                      <td>
                        <span className={"uv-pill " + (isBest ? "best" : v)}>
                          {isBest ? t("fit_best_p") : v === "ok" ? t("fit_ok") : v === "mid" ? t("fit_mid") : t("fit_heavy")}
                        </span>
                      </td>
                      <td className="ap-act">
                        {ti.run && (
                          <button
                            className="btn sm ap-run"
                            disabled={!canRun}
                            title={d.webgpuBool && !d.software ? t("fit_run_t") : t("a2_nogpu")}
                            aria-label={t("fit_run")}
                            onClick={() => startRun(ti)}
                          ><Icon n="play" s={12} /></button>
                        )}
                        <button
                          className="btn sm ghost ap-rec"
                          title={t("fit_recipe")}
                          aria-label={t("fit_recipe")}
                          onClick={() => setRec(ti)}
                        ><Icon n="keyboard" s={12} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h2 className="adv-h">{t("adv_rec_h")}</h2>
          <div className="uv-verdict">
            <div className="t">{t("fit_best")}: {best ? best.name : "—"}</div>
            <div className="d">
              {t("fit_reason")
                .replace("{ram}", d.ram)
                .replace("{gpu}", d.webgpu)
                .replace("{tier}", best ? best.name : "—")}
            </div>
            <div className="d">{t("m_adaptive_d")}</div>
          </div>

          <p className="uv-note">* {t("fit_note")}{d.vramEst ? " · " + t("ap_vram_note") : ""}</p>

          {rec && (() => {
            const q = d.ramUsed >= rec.need * 1.75 ? "Q5_K_M" : d.ramUsed >= rec.need ? "Q4_K_M" : "Q3_K_M";
            const llama = `# ${t("rec_get").replace("{q}", q)}\nllama-server -m ${rec.gguf}-${q}.gguf -ngl 99 -c 8192 --jinja`;
            const loyal =
              "hf download LoyalAI/loyal-6gb --local-dir loyal-6gb\n" +
              "# build the patched llama.cpp from the repo's runtime/ files, then:\n" +
              "./build/bin/llama-server -m loyal-6gb/loyal-6gb.gguf --jinja -ngl 99 --ctx-size 8192 --presence-penalty 1.5";
            return (
              <div className="ap-modal" onClick={(e) => { if (e.target === e.currentTarget) setRec(null); }}>
                <div className="ap-mbox" role="dialog" aria-modal="true" aria-label={t("fit_rec_h")}>
                  <div className="ap-mhead">
                    <h3><span className="ap-ic" aria-hidden="true"><Icon n="keyboard" s={15} /></span>{t("fit_rec_h")} — {rec.name}</h3>
                    <button onClick={() => setRec(null)} aria-label="Close">✕</button>
                  </div>
                  <div className="ap-mbody">
                    <p className="ap-mnote">{t("rec_ram").replace("{ram}", String(rec.need))} · {t("rec_note")}</p>

                    <b>{t("rec_ollama")}</b>
                    <Cmd text={`ollama run ${rec.ollama}`} />

                    <b>{t("rec_llama")}</b>
                    <Cmd text={llama} />
                    <span className="ap-mnote">{t("rec_lm")}</span>

                    {rec.need >= 12 && (
                      <div className="ap-loyal">
                        <b>{t("rec_loyal")}</b>
                        <span className="ap-mnote">Apache 2.0 · Qwen3.8-27B base · first checkpoint · 262K context</span>
                        <Cmd text={loyal} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
