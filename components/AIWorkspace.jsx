"use client";

// Native AI workspace — the full UniVersAI assistant experience built directly
// into the platform (no embeds): dark-neon design, conversation history,
// quick actions, the fourteen-tool belt, and a power switch that ignites
// the assistant like a lightbulb.

import { useEffect, useRef, useState } from "react";
import { useI18n } from "../lib/i18n";
import UniVersLogo from "./UniVersLogo";
import ArtFlow from "./ArtFlow";
import Icon from "./Icon";

const TOOLS = [
  { id: "judge", name: "Blind Judge", sub: "How a real reader sees it", ico: "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z\"/>" },
  { id: "plain", name: "Plain Talk", sub: "Strip the hype from any text", ico: "<path d=\"M4 6h16M4 12h10M4 18h7\"/>" },
  { id: "script", name: "Video Script", sub: "Short-form video script", ico: "<path d=\"M5 4h14v16H5zM8 8h8M8 12h8M8 16h5\"/>" },
  { id: "json", name: "JSON formatter", sub: "Pretty-print or minify JSON", ico: "<path d=\"M9 4H7v16h2M15 4h2v16h2\"/>" },
  { id: "regex", name: "Regex tester", sub: "Match, count and list groups", ico: "<path d=\"M12 4v16M6 7l12 10M18 7 6 17\"/>" },
  { id: "qr", name: "QR code", sub: "Text or link to PNG", ico: "<path d=\"M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z\"/>" },
  { id: "hash", name: "Hash & base64", sub: "SHA-256, SHA-1, base64", ico: "<path d=\"M9 4 7 20M17 4l-2 16M5 9h14M4 15h14\"/>" },
  { id: "b64img", name: "Image to base64", sub: "Inline a picture into CSS/HTML", ico: "<path d=\"M4 5h16v14H4zM4 15l4-4 3 3 4-5 5 6\"/>" },
  { id: "img2pdf", name: "Images to PDF", sub: "Several photos into one PDF", ico: "<path d=\"M8 3h8l4 4v14H4V3zM16 3v4h4M8 13h6M8 17h8\"/>" },
  { id: "compress", name: "Compress image", sub: "Shrink a photo to WebP/JPEG", ico: "<path d=\"M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5\"/>" },
  { id: "exif", name: "Strip metadata", sub: "Re-save a photo with no EXIF", ico: "<path d=\"M12 3l8 4v6c0 5-3.5 7.5-8 8-4.5-.5-8-3-8-8V7l8-4z\"/>" },
  { id: "csv", name: "CSV to JSON", sub: "Turn a sheet into records", ico: "<path d=\"M4 5h16v14H4zM4 10h16M4 15h16M10 5v14M15 5v14\"/>" },
  { id: "case", name: "Text toolkit", sub: "Case, count, slug, reverse", ico: "<path d=\"M6 7V5h12v2M12 5v14M9 19h6\"/>" },
  { id: "fit", name: "Device check", sub: "What AI runs on your device", ico: "<path d=\"M4 12h3l2-6 3 12 3-9 2 3h3\"/>" },
];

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
  const { t } = useI18n();
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [igniting, setIgniting] = useState(false);
  const [convos, setConvos] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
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
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      if (!res.ok || !res.body) throw new Error("offline");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = dec.decode(value, { stream: true }).split("\n").filter((l) => l.startsWith("data: "));
        for (const l of lines) {
          try {
            const j = JSON.parse(l.slice(5));
            if (j.type === "done") break;
            if (j.delta) {
              acc += j.delta;
              setMsgs([...next, { role: "assistant", content: acc }]);
              scroll();
            }
          } catch {}
        }
      }
    } catch {
      acc = t("assist_err");
      setMsgs([...next, { role: "assistant", content: acc }]);
    } finally {
      const final = [...next, { role: "assistant", content: acc || t("assist_err") }];
      setMsgs(final);
      setBusy(false);
      saveConvos(convos, id, final);
    }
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
          <div><b>14</b> — {t("a2_feat2")}</div>
          <div>{t("a2_feat1")}</div>
        </div>
      </aside>

      <main className="a2-main">
        <header className="a2-head">
          <span className="ai-dot a2-dot" aria-hidden="true" />
          <h2>{t("m_assistant")}</h2>
          <div className="a2-pow">
            <button className="a2-open-tab" onClick={() => window.open("/ai", "_blank")} title={t("ai_open_tab")} aria-label={t("ai_open_tab")}>↗ {t("ai_open_tab")}</button>
            <button className="a2-switch" onClick={togglePower} aria-label={t("ai_power_btn")} title={on ? t("ai_power_off") : t("ai_power_btn")}>
              <i>{on ? <Icon n="bolt" s={15} /> : "○"}</i>
            </button>
          </div>
        </header>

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
                  <button className="a2-chip" onClick={(e) => send(e, t("a2_chip4"))}>✎ {t("a2_chip4")}</button>
                </div>
                <div className="a2-feats">
                  <span className="a2-feat"><i /> {t("a2_feat1")}</span>
                  <span className="a2-feat"><i /> {t("a2_feat2")}</span>
                  <span className="a2-feat"><i /> {t("a2_feat3")}</span>
                </div>
                <div className="a2-caps">
                  <a href="/tools#studio=image" target="_blank" rel="noopener noreferrer"><Icon n="image" s={15} /> {t("a2_cap_img")}</a>
                  <a href="/tools#studio=video" target="_blank" rel="noopener noreferrer"><Icon n="film" s={15} /> {t("a2_cap_vid")}</a>
                  <a href="/tools#studio=tools" target="_blank" rel="noopener noreferrer"><Icon n="toolbox" s={15} /> {t("a2_cap_tools")}</a>
                </div>
                <section className="a2-tools">
                  <div className="a2-tools-t">
                    <h3>{t("a2_tools")}</h3>
                    <small>{t("a2_tools_hint")}</small>
                  </div>
                  <div className="a2-grid">
                    {TOOLS.map((tl) => (
                      <div key={tl.id} className="a2-tool">
                        <button className="a2-tool-main" onClick={() => window.open("/tools#tool=" + tl.id, "_blank")}>
                          <span className="ic"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: tl.ico }} /></span>
                          <span className="tx">
                            <b>{tl.name}</b>
                            <small>{tl.sub}</small>
                          </span>
                        </button>
                        <button className="a2-tool-ask" title={t("a2_tool_ask")} onClick={() => {
                          const p = t("a2_tool_ask") + " \u201C" + tl.name + "\u201D";
                          setQ(p);
                          setTimeout(() => taRef.current && taRef.current.focus(), 40);
                        }}>✦</button>
                      </div>
                    ))}
                  </div>
                </section>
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
