// Submission store — uses the `submissions` table when it exists in Supabase,
// otherwise transparently falls back to localStorage (single-device demo).
// See supabase-submissions.sql for the schema upgrade.

import { supabase } from "./supabase";

const LKEY = "universai_submissions";
let dbMissing = false;

function localAll() {
  try { return JSON.parse(localStorage.getItem(LKEY) || "[]"); } catch { return []; }
}
function saveLocal(list) {
  try { localStorage.setItem(LKEY, JSON.stringify(list.slice(0, 300))); } catch {}
}

export async function addSub(sub) {
  const row = {
    id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    created_at: new Date().toISOString(),
    ...sub,
  };
  if (!dbMissing) {
    try {
      const { error } = await supabase.from("submissions").insert({
        assignment_id: row.assignment_id || null,
        student_id: row.student_id || null,
        student_name: row.student_name || null,
        file_path: row.file_path || null,
        file_name: row.file_name || null,
        note: row.note || null,
        ai_score: row.ai_score ?? null,
        ai_verdict: row.ai_verdict || null,
        ai_signals: row.ai_signals || null,
      });
      if (!error) return row;
      dbMissing = true;
    } catch { dbMissing = true; }
  }
  saveLocal([row, ...localAll()]);
  return row;
}

export async function listSubs(assignmentId) {
  let rows = [];
  if (!dbMissing) {
    try {
      const { data, error } = await supabase
        .from("submissions")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error) rows = data || [];
      else dbMissing = true;
    } catch { dbMissing = true; }
  }
  const local = localAll();
  const seen = new Set(rows.map((r) => r.id));
  const merged = [...rows, ...local.filter((r) => !seen.has(r.id))];
  return assignmentId ? merged.filter((r) => r.assignment_id === assignmentId) : merged;
}
