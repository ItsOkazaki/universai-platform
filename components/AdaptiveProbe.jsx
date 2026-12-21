"use client";

// Adaptive Computing Framework — module 3. Measures the device (CPU, memory,
// graphics) in the browser and reports which AI model sizes it can run
// locally (4-bit quantised models, from Tiny to Ultra). Estimates only;
// nothing leaves the device.

import { useState } from "react";
import { useI18n } from "../lib/i18n";

const TIERS = [
  { name: "Tiny · ~0.5B",  need: 1,  models: "Qwen3-0.6B · Llama 3.2 1B · SmolLM2",     useKey: "use0" },
  { name: "Small · ~1.5B", need: 2,  models: "Qwen3-1.7B · Gemma 3 1B · Phi-4-mini",     useKey: "use1" },
  { name: "Medium · ~3B",  need: 4,  models: "Llama 3.2 3B · Qwen3-4B · Gemma 3 4B",     useKey: "use2" },
  { name: "Large · ~8B",   need: 8,  models: "Qwen3-8B · Llama 3.1 8B · Mistral 7B",     useKey: "use3" },
  { name: "XL · ~14B",     need: 12, models: "Qwen3-14B · Phi-4 14B · Gemma 3 12B",      useKey: "use4" },
  { name: "XXL · ~32B",    need: 24, models: "Qwen3-32B · Gemma 3 27B",                  useKey: "use5" },
  { name: "Ultra · ~70B",  need: 48, models: "Llama 3.1 70B · Qwen2.5-72B",              useKey: "use6" },
];

// Turn raw WebGL renderer strings (ANGLE wrappers, API suffixes) into the
// actual graphics chip name when possible.
function prettyGpu(s) {
  if (!s) return s;
  let g = String(s).replace(/^ANGLE\s*\(/i, "").replace(/\)$/, "");
  const parts = g.split(",");
  const pick =
    parts.find((p) =>
      /Graphics|GPU|Radeon|GeForce|Adreno|Mali|Arc|SwiftShader|llvmpipe|Apple|NVIDIA|Intel|AMD|Qualcomm/i.test(p) &&
      !/^\s*(Direct3D|OpenGL|Vulkan|Metal|D3D)/i.test(p)
    ) || parts.slice(1).join(",") || g;
  g = pick
    .replace(/\(0x[0-9A-Fa-f]+\)/g, "")
    .replace(/\bDirect3D.*$/i, "")
    .replace(/\b(OpenGL|Vulkan|Metal|D3D)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return g || s;
}

export default function AdaptiveProbe() {
  const { t } = useI18n();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);

  async function measure() {
    setBusy(true);
    const cores = navigator.hardwareConcurrency || null;
    const ram = navigator.deviceMemory || null;

    let gpu = null, webgpu = false;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : (gl ? "WebGL" : null);
    } catch {}
    try { webgpu = !!navigator.gpu; } catch {}

    let storage = null;
    try {
      const est = await navigator.storage.estimate();
      if (est && est.quota) storage = Math.round(est.quota / 1e9) + " GB";
    } catch {}

    // Conservative fallback when the browser withholds memory info.
    const ramUsed = ram || (cores && cores >= 8 ? 8 : 4);
    const webgpuBoost = webgpu ? 1 : 0;

    setD({
      cores: cores ? String(cores) : t("no"),
      ram: ram ? ram + " GiB" : ramUsed + " GiB*",
      gpu: prettyGpu(gpu) || t("no"),
      webgpu: webgpu ? t("yes") : t("no"),
      storage: storage || t("no"),
      ramUsed,
      webgpuBoost,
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
          <div className="uv-grid4">
            <div className="uv-stat"><div className="k">{t("d_cpu")}</div><div className="v">{d.cores}</div></div>
            <div className="uv-stat"><div className="k">{t("d_ram")}</div><div className="v">{d.ram}</div></div>
            <div className="uv-stat"><div className="k">{t("d_webgpu")}</div><div className="v">{d.webgpu}</div></div>
            <div className="uv-stat"><div className="k">{t("d_store")}</div><div className="v">{d.storage}</div></div>
            <div className="uv-stat" style={{ gridColumn: "1 / -1" }}><div className="k">{t("d_gpu")}</div><div className="v" style={{ fontSize: ".86rem" }}>{d.gpu}</div></div>
          </div>

          <table className="uv-table">
            <thead>
              <tr>
                <th>{t("fit_tier")}</th>
                <th>{t("fit_need")}</th>
                <th>{t("fit_use")}</th>
                <th>{t("fit_models")}</th>
                <th>{t("fit_verdict")}</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((ti) => {
                const v = verdict(ti.need);
                const isBest = best && ti.name === best.name;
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
                  </tr>
                );
              })}
            </tbody>
          </table>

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

          <p className="uv-note">* {t("fit_note")}</p>
        </>
      )}
    </div>
  );
}
