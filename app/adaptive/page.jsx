// Adaptive Computing Framework module page (third contribution).

import ModuleShell from "../../components/ModuleShell";
import AdaptiveProbe from "../../components/AdaptiveProbe";

export const metadata = {
  title: "UniVersAI | الإطار التكيفي",
  description: "الإطار التكيفي للحوسبة داخل UniVersAI — يقيس قدرات الجهاز ويقترح حجم النموذج المحلي من Tiny إلى Ultra",
};

export default function AdaptivePage() {
  return (
    <ModuleShell active="adaptive">
      <AdaptiveProbe />
    </ModuleShell>
  );
}
