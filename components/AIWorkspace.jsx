"use client";
const openTab = (url) => { try { const w = window.open(url, "_blank"); if (!w) location.href = url; } catch { location.href = url; } };

// Native AI workspace — the full UniVersAI assistant experience built directly
// into the platform (no embeds): dark-neon design, conversation history,
// quick actions, the full tool belt, and a power switch that ignites
// the assistant like a lightbulb.

import { useEffect, useRef, useState } from "react";
import { useI18n, hasKey } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import UniVersLogo from "./UniVersLogo";
import ArtFlow from "./ArtFlow";
import Icon from "./Icon";
import { TOOLS } from "./ToolBelt";

const HKEY = "universai_platform_ai_chats";
const ONKEY = "universai_ai_on";

const BULB = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.2 17.4h5.6M10.3 20.3h3.4M12 2.6a6.2 6.2 0 0 0-3.7 11.2c.62.5 1.02 1.2 1.12 2l.1.75h4.96l.1-.75c.1-.8.5-1.5 1.12-2A6.2 6.2 0 0 0 12 2.6z" />
    <path d="M12.4 6.6l-1.7 3.5h2.4l-1.5 3.2" strokeWidth="1.9" />
  </svg>
);

// Small formatter: ```code blocks``, `inline code`, **bold**, line breaks.
function Rich({ text }) {
  const parts = String(text || "").split(/```/);
  return (
    <>
      {parts.map((seg, i) =>
        i % 2 === 1 ? (
          <pre key={i}><code>{seg.replace(/^\n/, "")}</code></pre>
        ) : (
          seg.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((p, j) => {
            if (/^\*\*[^*]+\*\*$/.test(p)) return <b key={i + "-" + j}>{p.slice(2, -2)}</b>;
            if (/^`[^`]+`$/.test(p)) return <code key={i + "-" + j}>{p.slice(1, -1)}</code>;
            return <span key={i + "-" + j}>{p}</span>;
          })
        )
      )}
    </>
  );
}

export default function AIWorkspace() {
  const { t, lang } = useI18n();
  const tx = (k, fb) => (hasKey(k) ? t(k) : fb);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [igniting, setIgniting] = useState(false);
  const [convos, setConvos] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("cloud");          // cloud | local
  const [locModel, setLocModel] = useState(null);      // {id,label,size} chosen on /adaptive
  const [locState, setLocState] = useState("off");     // off | loading | ready | nogpu | error
  const [locProg, setLocProg] = useState(0);
  const engRef = useRef(null);
  const scRef = useRef(null);
  const taRef = useRef(null);

  useEffect(() => {
    try {
      setOn(localStorage.getItem(ONKEY) === "1");
      const h = JSON.parse(localStorage.getItem(HKEY) || "[]");
      if (Array.isArray(h)) setConvos(h);
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(HKEY, JSON.stringify(convos.slice(0, 30))); } catch {}
  }, [convos]);

  // WebGPU alone isn't enough — a software renderer (SwiftShader/llvmpipe)
  // would crawl through a model download, so refuse it up front.
  function gpuOk() {
    if (typeof navigator === "undefined" || !navigator.gpu) return false;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      const r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
      if (/SwiftShader|llvmpipe|Software/i.test(r)) return false;
    } catch {}
    return true;
  }

  // Load the local (in-browser) model picked on /adaptive — auto-start once.
  useEffect(() => {
    if (!ready) return;
    try {
      const raw = localStorage.getItem("uv_local_model");
      if (!raw) return;
      const m = JSON.parse(raw);
      if (m && m.id) {
        setLocModel(m);
        if (gpuOk()) loadLocal(m);
        else { setMode("local"); setLocState("nogpu"); }
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // WebLLM: download the quantised model into the browser and run it on WebGPU.
  async function loadLocal(m) {
    const model = m || locModel || { id: "SmolLM2-1.7B-Instruct-q4f16_1-MLC", label: "SmolLM2 1.7B", size: "≈1.1 GB" };
    setLocModel(model);
    setMode("local");
    if (!gpuOk()) { setLocState("nogpu"); return; }
    if (engRef.current) { setLocState("ready"); return; }
    setLocState("loading");
    setLocProg(0);
    try {
      const w = await import("@mlc-ai/web-llm");
      engRef.current = await w.CreateMLCEngine(model.id, {
        initProgressCallback: (r) => setLocProg(Math.min(100, Math.round((r.progress || 0) * 100))),
      });
      setLocState("ready");
    } catch (e) {
      console.warn("local model failed to start", e);
      setLocState("error");
    }
  }

  function ignite() {
    setIgniting(true);
    setTimeout(() => {
      setIgniting(false);
      setOn(true);
      try { localStorage.setItem(ONKEY, "1"); } catch {}
      setTimeout(() => taRef.current && taRef.current.focus(), 140);
    }, 950);
  }

  function togglePower() {
    if (on) { setOn(false); try { localStorage.setItem(ONKEY, "0"); } catch {} }
    else ignite();
  }

  function saveConvos(next, id, list) {
    const title = (list.find((m) => m.role === "user") || {}).content || t("ai_new");
    const entry = { id, title: String(title).slice(0, 46), msgs: list, ts: Date.now() };
    setConvos([entry, ...next.filter((c) => c.id !== id)].slice(0, 30));
  }

  function newChat() {
    setActiveId(null);
    setMsgs([]);
    setTimeout(() => taRef.current && taRef.current.focus(), 60);
  }

  function openChat(c) {
    setActiveId(c.id);
    setMsgs(Array.isArray(c.msgs) ? c.msgs : []);
  }

  function delChat(id, e) {
    e.stopPropagation();
    setConvos((prev) => prev.filter((c) => c.id !== id));
    if (activeId === id) { setActiveId(null); setMsgs([]); }
  }

  const scroll = () => requestAnimationFrame(() => {
    const el = scRef.current; if (el) el.scrollTop = el.scrollHeight;
  });

  async function send(e, preset) {
    if (e && e.preventDefault) e.preventDefault();
    const text = (preset !== undefined ? preset : q).trim();
    if (!text || busy || !on) return;
    setQ("");
    const id = activeId || "c" + Date.now();
    setActiveId(id);
    const next = [...msgs, { role: "user", content: text }];
    const view = [...next, { role: "assistant", content: "" }];
    setMsgs(view);
    setBusy(true);
    scroll();
    let acc = "";

    // ---------- LOCAL MODE: reply straight from the in-browser model ----------
    if (mode === "local") {
      if (!engRef.current) await loadLocal();
      if (engRef.current) {
        try {
          const it = await engRef.current.chat.completions.create({
            messages: next,
            stream: true,
            temperature: 0.7,
            max_tokens: 1024,
          });
          for await (const ch of it) {
            const dd = ch && ch.choices && ch.choices[0] && ch.choices[0].delta ? ch.choices[0].delta.content : "";
            if (dd) { acc += dd; setMsgs([...next, { role: "assistant", content: acc }]); scroll(); }
          }
        } catch { acc = ""; }
        if (!acc) acc = t("assist_err");
        const final = [...next, { role: "assistant", content: acc }];
        setMsgs(final);
        setBusy(false);
        saveConvos(convos, id, final);
        return;
      }
      setMsgs([...next, { role: "assistant", content: t("a2_loc_err") }]);
      setBusy(false);
      return;
    }

    for (let attempt = 0; attempt < 3 && !acc; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 1400 * attempt));
      let failed = false;
      try {
        const { data: sd } = await supabase.auth.getSession();
        const res = await fetch("/api/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + (sd.session?.access_token || "") },
          body: JSON.stringify({ messages: next }),
        });
        if (!res.ok || !res.body) failed = true;
        else {
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          outer: for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            const lines = dec.decode(value, { stream: true }).split("\n").filter((l) => l.startsWith("data: "));
            for (const l of lines) {
              try {
                const j = JSON.parse(l.slice(5));
                if (j.error) { failed = true; break outer; }
                if (j.type === "done") break outer;
                if (j.delta) {
                  acc += j.delta;
                  setMsgs([...next, { role: "assistant", content: acc }]);
                  scroll();
                }
              } catch {}
            }
          }
        }
      } catch { failed = true; }
      if (failed && acc) break;
      if (failed) acc = "";
      if (!failed && !acc) continue;
    }
    if (!acc) acc = t("assist_err");
    const final = [...next, { role: "assistant", content: acc }];
    setMsgs(final);
    setBusy(false);
    saveConvos(convos, id, final);
  }

  if (!ready) return <div className="a2" />;

  const showHero = msgs.length === 0;

  return (
    <div className={"a2" + (on ? " on" : "") + (igniting ? " igniting" : "")}>
      <aside className="a2-side">
        <button className="a2-new" onClick={newChat}>＋ {t("ai_new")}</button>
        <div className="a2-hist-t">{t("a2_hist")}</div>
        <div className="a2-hist">
          {convos.length === 0 ? (
            <div style={{ opacity: .5, fontSize: ".78rem", padding: "8px 4px" }}>{t("a2_hist_empty")}</div>
          ) : (
            convos.map((c) => (
              <div key={c.id} className={"a2-item" + (c.id === activeId ? " on" : "")} onClick={() => openChat(c)}>
                <span>{c.title}</span>
                <button onClick={(e) => delChat(c.id, e)} aria-label={t("a2_del")} title={t("a2_del")}>✕</button>
              </div>
            ))
          )}
        </div>
        <div className="a2-side-foot">
          <div><b>{TOOLS.length}</b> — {t("a2_tools")}</div>
          <div>{t("a2_feat1")}</div>
        </div>
      </aside>

      <main className="a2-main">
        <header className="a2-head">
          <span className="ai-dot a2-dot" aria-hidden="true" />
          <h2>{t("m_assistant")}</h2>
          <div className="a2-pow">
            <button
              className={"a2-loc" + (mode === "local" ? " on" : "")}
              onClick={() => { if (mode === "local") setMode("cloud"); else loadLocal(); }}
              aria-label={mode === "local" ? t("a2_cloud") : t("a2_local")}
              title={mode === "local" ? t("a2_cloud") : t("fit_run_t")}
            >
              <Icon n={mode === "local" ? "cpu" : "globe"} s={13} />
              {mode === "local" ? t("a2_local") : t("a2_cloud")}
            </button>
            <button className="a2-switch" onClick={togglePower} aria-label={t("ai_power_btn")} title={on ? t("ai_power_off") : t("ai_power_btn")}>
              <i>{on ? <Icon n="bolt" s={15} /> : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true"><path d="M12 3v8" /><path d="M6.8 6.8a7.5 7.5 0 1 0 10.4 0" /></svg>}</i>
            </button>
          </div>
        </header>

        {mode === "local" && locState !== "off" && (
          <div className="a2-strip" role="status">
            {locState === "loading" && (
              <div className="a2-dl">
                <i style={{ width: locProg + "%" }} />
                <span>{t("a2_dl")} {locProg}%</span>
              </div>
            )}
            {locState === "ready" && (
              <span className="a2-badge">✓ {t("a2_ready").replace("{m}", (locModel && locModel.label) || "")}</span>
            )}
            {locState === "nogpu" && <span className="a2-badge warn">⚠ {t("a2_nogpu")}</span>}
            {locState === "error" && <span className="a2-badge warn">⚠ {t("a2_loc_err")}</span>}
          </div>
        )}

        <div className="a2-scroll" ref={scRef}>
          {showHero ? (
            <div className="a2-hero">
              <ArtFlow className="a2-art" opacity={0.42} density={5} />
              <UniVersLogo activeSegment={on ? "ai" : "univers"} size="hero" className="a2-logo" />
              {!on ? (
                <button className="a2-orb" onClick={ignite} aria-label={t("ai_power_btn")}>{BULB}</button>
              ) : (
                <div className="a2-orb" aria-hidden="true">{BULB}</div>
              )}
              <h1>{t("a2_hero")}</h1>
              <p>{on ? t("a2_sub") : t("ai_power_note")}</p>
              <div className={"a2-live" + (on ? "" : " a2-locked")}>
                <div className="a2-chips">
                  <button className="a2-chip" onClick={(e) => send(e, t("a2_chip1"))}>✦ {t("a2_chip1")}</button>
                  <button className="a2-chip" onClick={(e) => send(e, t("a2_chip2"))}>↗ {t("a2_chip2")}</button>
                  <button className="a2-chip" onClick={(e) => send(e, t("a2_chip3"))}>{"{ }"} {t("a2_chip3")}</button>
                  <button className="a2-chip" onClick={(e) => send(e, t("a2_chip4"))}><Icon n="pen" s={14} /> {t("a2_chip4")}</button>
                </div>
<section className="a2-tools">
                  <div className="a2-tools-t">
                    <h2>{t("a2_tools")}</h2>
                    <small>{t("a2_tools_hint")}</small>
                  </div>
                  <div className="a2-grid">
                    {TOOLS.map((tl) => (
                      <div key={tl.id} className="a2-tool" data-tool={tl.id}>
                        <button className="a2-tool-main" onClick={() => openTab("/tools#tool=" + tl.id)}>
                          <span className="ic"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: tl.ico }} /></span>
                          <span className="tx">
                            <b>{tx("tn_" + tl.id, tl.name)}</b>
                            <small>{tx("ts_" + tl.id, tl.sub)}</small>
                          </span>
                        </button>
                        <button className="a2-tool-ask" title={t("a2_tool_ask")} onClick={() => {
                          const p = t("a2_tool_ask") + " \u201C" + tx("tn_" + tl.id, tl.name) + "\u201D";
                          setQ(p);
                          setTimeout(() => taRef.current && taRef.current.focus(), 40);
                        }}>{t("ask_short")}</button>
                      </div>
                    ))}
                  </div>
                </section>
                <div className="a2-feats">
                  <span className="a2-feat"><i /> {t("a2_feat1")}</span>
                  <span className="a2-feat"><i /> {t("a2_feat2")}</span>
                  <span className="a2-feat"><i /> {t("a2_feat3")}</span>
                </div>
                <div className="a2-caps">
                  <a href="/tools#studio=image" onClick={(e) => { e.preventDefault(); openTab("/tools#studio=image"); }}><Icon n="image" s={15} /> {t("a2_cap_img")}</a>
                  <a href="/tools#studio=video" onClick={(e) => { e.preventDefault(); openTab("/tools#studio=video"); }}><Icon n="film" s={15} /> {t("a2_cap_vid")}</a>
                  <a href="/tools#studio=tools" onClick={(e) => { e.preventDefault(); openTab("/tools#studio=tools"); }}><Icon n="toolbox" s={15} /> {t("a2_cap_tools")}</a>
                </div>
                
              </div>
              {!on && (
                <div className="a2-chips" style={{ marginTop: 14 }}>
                  <span className="a2-chip" style={{ cursor: "default", opacity: .8 }}>{t("ai_power_sub")}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="a2-thread">
              {msgs.map((m, i) =>
                m.role === "user" ? (
                  <div key={i} className="a2-m u"><Rich text={m.content} /></div>
                ) : m.content ? (
                  <div key={i} className="a2-m a"><Rich text={m.content} /></div>
                ) : (
                  <div key={i} className="a2-m a">
                    <span className="a2-typing" aria-label={t("ai_thinking")}><i /><i /><i /></span>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <form className={"a2-composer" + (on ? "" : " off")} onSubmit={send}>
          <textarea
            ref={taRef}
            rows={1}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e); }
            }}
            placeholder={on ? t("assist_ph") : t("ai_power_sub")}
            disabled={!on}
            aria-label={t("assist_ph")}
          />
          <button className="a2-send" type="submit" disabled={!on || busy || !q.trim()} aria-label={t("assist_send")}>↑</button>
        </form>
      </main>
    </div>
  );
}
