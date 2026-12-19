"use client";

// The three project contributions, presented as the main modules of UniVersAI.

import Link from "next/link";
import { useI18n } from "../lib/i18n";

export default function ModuleHub() {
  const { t } = useI18n();
  const items = [
    { key: "platform", href: "/portal", ic: "▦", c: "contrib1", title: "m_platform", desc: "m_platform_d", on: true },
    { key: "assistant", href: "/ai", ic: "✦", c: "contrib2", title: "m_assistant", desc: "m_assistant_d", on: false },
    { key: "adaptive", href: "/adaptive", ic: "⬡", c: "contrib3", title: "m_adaptive", desc: "m_adaptive_d", on: false },
  ];
  return (
    <section className="uv-hub">
      <div className="uv-hub-head">
        <h2>{t("hub_title")}</h2>
        <p>{t("hub_sub")}</p>
      </div>
      <div className="uv-hub-grid">
        {items.map((m) => (
          <Link key={m.key} href={m.href} className={"uv-mod" + (m.on ? " on" : "")}>
            <span className="chip">{t(m.c)}</span>
            <span className="ic" aria-hidden="true">{m.ic}</span>
            <h3>{t(m.title)}</h3>
            <p>{t(m.desc)}</p>
            <span className="go">{m.on ? t("here") : t("open_mod") + " ←"}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
