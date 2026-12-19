"use client";

// UniVersAI dynamic logo — one unified wordmark, two states of illumination.
// `activeSegment` controls which half lights up:
//   "univers" -> UniVers lit (icy white), AI dimmed   [brand / navigation / default]
//   "ai"      -> AI lit (violet glow), UniVers dimmed [AI interface / processing / chatbot]
// The two segments always share one typography, size, baseline and spacing;
// only brightness, color intensity and glow change. Transitions are smooth and
// respect prefers-reduced-motion (see .uvl rules in globals.css).

export default function UniVersLogo({ activeSegment = "univers", size = "md", className = "" }) {
  const seg = activeSegment === "ai" ? "ai" : "univers";
  return (
    <span
      className={`uvl uvl-${size} uvl-on-${seg}${className ? " " + className : ""}`}
      role="img"
      aria-label="UniVersAI"
    >
      <span className="uvl-seg uvl-s-univers">UniVers</span><span className="uvl-seg uvl-s-ai">AI</span>
    </span>
  );
}
