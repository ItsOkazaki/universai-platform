"use client";

// UniVersAI dynamic logo — one unified wordmark, two states of illumination.
// `activeSegment` controls which half lights up:
//   "univers" -> UniVers lit with the dual glow (Uni lime + Vers violet), AI dimmed
//                [brand / navigation / default]
//   "ai"      -> AI lit (white glow), UniVers dimmed [AI interface / processing / chatbot]
// The segments always share one typography, size, baseline and spacing; only
// brightness, color intensity and glow change. Transitions are smooth and
// respect prefers-reduced-motion (see .uvl rules in globals.css).

export default function UniVersLogo({ activeSegment = "univers", size = "md", className = "" }) {
  const seg = activeSegment === "ai" ? "ai" : "univers";
  return (
    <span
      className={`uvl uvl-${size} uvl-on-${seg}${className ? " " + className : ""}`}
      role="img"
      aria-label="UniVersAI"
    >
      <span className="uvl-seg uvl-s-univers"><span className="uvl-uni">Uni</span><span className="uvl-vers">Vers</span></span><span className="uvl-seg uvl-s-ai">AI</span>
    </span>
  );
}
