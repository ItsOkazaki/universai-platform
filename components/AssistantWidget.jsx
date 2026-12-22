"use client";

// UniVersAI floating assistant (module 2 surface). RTL-first Arabic UI; the AI
// streams through the /api/ai bridge so the provider never sees the user.

import { useRef, useState, useEffect } from "react";
import Icon from './Icon';
import { createPortal } from "react-dom";
import { useI18n } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import UniVersLogo from "./UniVersLogo";

const FABKEY = "uv_fab_state"; // {left, top, hidden} — user's draggable/hide state

export default function AssistantWidget() {
  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState([]);
  const scRef = useRef(null);

  // --- draggable + hideable floating button ---
  const [pos, setPos] = useState(null);      // {left, top} in px, null = CSS default corner
  const [hidden, setHidden] = useState(false);
  const dragRef = useRef(null);
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(FABKEY) || "null");
      if (s && typeof s === "object") { if (s.left != null) setPos({ left: s.left, top: s.top }); setHidden(!!s.hidden); }
    } catch {}
  }, []);
  const saveFab = (p, h) => {
    try { localStorage.setItem(FABKEY, JSON.stringify({ left: p ? p.left : null, top: p ? p.top : null, hidden: h })); } catch {}
  };
  const fabDown = (e) => {
    if (e.button != null && e.button !== 0) return;
    if (e.target.closest(".uv-fab-x")) return;
    const r = e.currentTarget.getBoundingClientRect();
    dragRef.current = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, w: r.width, h: r.height, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const fabMove = (e) => {
    const d = dragRef.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    const left = Math.min(Math.max(8, d.l + dx), window.innerWidth - d.w - 8);
    const top = Math.min(Math.max(8, d.t + dy), window.innerHeight - d.h - 8);
    setPos({ left, top });
  };
  const fabUp = () => {
    const d = dragRef.current; dragRef.current = null;
    if (!d) return;
    if (d.moved) { setPos((p) => { saveFab(p, hidden); return p; }); }
    else setOpen((o) => !o);
  };
  const fabKey = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((o) => !o); } };
  const hideFab = (e) => { e.stopPropagation(); setOpen(false); setHidden(true); saveFab(pos, true); };
  const restoreFab = () => { setHidden(false); saveFab(pos, false); };

  const scroll = () => requestAnimationFrame(() => {
    const el = scRef.current; if (el) el.scrollTop = el.scrollHeight;
  });

  async function send(e) {
    e.preventDefault();
    const text = q.trim();
    if (!text || busy) return;
    setQ("");
    const next = [...msgs, { role: "user", content: text }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setBusy(true);
    try {
      const { data: sd } = await supabase.auth.getSession();
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + (sd.session?.access_token || "") },
        body: JSON.stringify({ messages: next }),
      });
      if (!res.ok || !res.body) throw new Error("offline");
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
            if (j.type === "done") break;
            if (j.delta) { acc += j.delta; setMsgs([...next, { role: "assistant", content: acc }]); scroll(); }
          } catch {}
        }
      }
    } catch {
      setMsgs([...next, { role: "assistant", content: t("assist_err") }]);
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) return null;
  // Portal to body: the fixed pill/panel must stack above sibling floaters
  // (help, feedback) regardless of ancestor stacking contexts.
  return createPortal(
    <>
      {hidden ? (
        <button
          className="uv-fab uv-fab-dot"
          style={pos ? { left: pos.left, top: pos.top, right: "auto", bottom: "auto" } : undefined}
          onClick={restoreFab}
          aria-label={t("nav_ai")}
          title={t("fab_restore")}
        >
          <Icon n="sparkles" s={14} />
        </button>
      ) : (
        <span
          className="uv-fab-wrap" data-open={open ? "1" : "0"}
          style={pos ? { left: pos.left, top: pos.top, right: "auto", bottom: "auto" } : undefined}
          onPointerDown={fabDown}
          onPointerMove={fabMove}
          onPointerUp={fabUp}
        >
          <button
            className="uv-fab"
            onKeyDown={fabKey}
            aria-label={t("nav_ai")}
            title={t("fab_hint")}
          >
            <span className="uv-fab-ic" aria-hidden="true"><Icon n="sparkles" s={13} /></span>
            <span className="uv-fab-tx">{t("nav_ai")}</span>
          </button>
          <button className="uv-fab-x" onClick={hideFab} aria-label={t("fab_hide")} title={t("fab_hide")}>✕</button>
        </span>
      )}

      {open && (
        <section className="uv-panel" aria-label={t("nav_ai")}>
          <header className="uv-panel-head">
            <span className="uv-mark">U</span>
            <div>
              <b>{t("nav_ai")}</b>
              <small><UniVersLogo activeSegment="ai" size="xs" /></small>
            </div>
            <button className="uv-x" onClick={() => setOpen(false)} aria-label="✕">✕</button>
          </header>

          <div className="uv-msgs" ref={scRef}>
            {msgs.length === 0 ? (
              <div className="uv-empty">{t("assist_intro")}</div>
            ) : (
              msgs.map((m, i) => (
                <div key={i} className={"uv-msg " + (m.role === "user" ? "u" : "a")}>{m.content}</div>
              ))
            )}
          </div>

          <form className="uv-send" onSubmit={send}>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("assist_ph")}
              aria-label={t("assist_ph")}
            />
            <button type="submit" disabled={busy}>{busy ? "…" : t("assist_send")}</button>
          </form>
        </section>
      )}
    </>,
    document.body
  );
}
