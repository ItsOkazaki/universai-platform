"use client";

// Adaptive Computing Framework — module 3. Measures the device (CPU, memory,
// graphics) in the browser and reports which AI model sizes it can run
// locally. Estimates only; nothing leaves the device.

import { useState } from "react";
import { useI18n } from "../lib/i18n";

const TIERS = [
  { name: "Tiny · ~0.4B", need: 1 },
  { name: "Small · ~1B", need: 2 },
  { name: "Medium · ~3B", need: 4 },
  { name: "Large · ~8B", need: 8 },
];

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
      gpu: gpu || t("no"),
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

  return (
    <div className="uv-adp">
      <span className="uv-chip">{t("contrib3")}</span>
      <h1>{t("m_adaptive")}</h1>
      <p className="lead">{t("adv_hero_d")}</p>

      <button className="uv-cta" onClick={measure} disabled={busy}>
        {busy ? t("measuring") : t("measure")}
      </button>

      {d && (
        <>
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
                <th>{t("fit_verdict")}</th>
              </tr>
            </thead>
            <tbody>
              {TIERS.map((ti) => {
                const v = verdict(ti.need);
                return (
                  <tr key={ti.name}>
                    <td><b>{ti.name}</b></td>
                    <td>{ti.need} GiB</td>
                    <td>
                      <span className={"uv-pill " + v}>
                        {v === "ok" ? t("fit_ok") : v === "mid" ? t("fit_mid") : t("fit_heavy")}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="uv-verdict">
            <div className="t">
              {t("fit_ok")}: {TIERS.filter((ti) => verdict(ti.need) === "ok").slice(-1)[0]?.name || "—"}
            </div>
            <div className="d">{t("m_adaptive_d")}</div>
          </div>

          <p className="uv-note">* {t("fit_note")}</p>
        </>
      )}
    </div>
  );
}
