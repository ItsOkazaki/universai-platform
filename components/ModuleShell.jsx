"use client";

// UniVersAI module shell: the branded top bar shared by the module pages
// (AI Assistant, Adaptive Computing Framework) with the three project
// modules always visible as the main navigation.

import Link from "next/link";
import { useI18n } from "../lib/i18n";
import UniVersLogo from "./UniVersLogo";
import Icon from "./Icon";

const MODULES = [
  { key: "platform", href: "/portal", ic: "grid", label: "m_platform" },
  { key: "assistant", href: "/ai", ic: "sparkles", label: "m_assistant" },
  { key: "adaptive", href: "/adaptive", ic: "cpu", label: "nav_adaptive" },
];

export default function ModuleShell({ active, children }) {
  const { t, lang } = useI18n();
  return (
    <div dir={lang === "ar" ? "rtl" : "ltr"}>
      <header className="uv-top">
        <Link href="/portal" className="uv-brand">
          <UniVersLogo activeSegment={active === "assistant" ? "ai" : "univers"} size="nav" />
        </Link>
        <nav className="uv-tabs">
          {MODULES.map((m) => (
            <Link key={m.key} href={m.href} className={"uv-tab" + (active === m.key ? " on" : "")}>
              <span aria-hidden="true"><Icon n={m.ic} s={16} /></span>
              {t(m.label)}
            </Link>
          ))}
        </nav>
      </header>
      <div className="uv-body">{children}</div>
    </div>
  );
}
