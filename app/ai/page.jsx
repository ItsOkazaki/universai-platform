// AI Assistant module: native full-screen workspace, integrated in the
// platform shell (no embeds).

import ModuleShell from "../../components/ModuleShell";
import AIWorkspace from "../../components/AIWorkspace";

export const metadata = {
  title: "UniVersAI | المساعد الذكي",
  description: "المساعد الذكي داخل UniVersAI",
};

export default function AIPage() {
  return (
    <ModuleShell active="assistant">
      <AIWorkspace />
    </ModuleShell>
  );
}
