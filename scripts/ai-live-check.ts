/**
 * Live provider check: exercises the three AI features through the app's own
 * adapter (src/lib/ai.ts) against a real model endpoint.
 *
 * Run with:  DATA_DIR=/tmp/cp-ai npx tsx scripts/ai-live-check.ts
 * Never prints the API key; only the resolved host, model and run status.
 */
import { all, one } from "../src/lib/db";
import { ensureSeeded, DEMO_EMAIL } from "../src/lib/seed";
import { buildGap, getProfile, latestGap, matchProjects } from "../src/lib/engine";
import {
  aiProviderLabel,
  coachAnswer,
  explainGap,
  explainMatches,
  isAIEnabled,
} from "../src/lib/ai";

const clip = (value: string | null | undefined, limit = 260): string =>
  (value || "").replace(/\s+/g, " ").trim().slice(0, limit);

async function main() {
  await ensureSeeded();

  const user = await one<{ id: string }>("SELECT id FROM users WHERE email = ?", [DEMO_EMAIL]);
  if (!user) throw new Error("demo user was not seeded");

  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id ?? "role_ml_engineer";
  const gap = await latestGap(user.id) ?? await buildGap(user.id, roleId);
  const matches = await matchProjects(user.id, roleId, 3);

  console.log("provider   :", aiProviderLabel());
  console.log("ai enabled :", isAIEnabled());
  console.log("target role:", roleId, "| gap items:", gap.gaps.length, "| project matches:", matches.length);

  // 1. Career coach -----------------------------------------------------------
  let started = Date.now();
  const coach = await coachAnswer(
    user.id,
    "I have exams for two weeks. How should I adjust my plan?",
  );
  console.log(`\n[1] COACH    ${Date.now() - started}ms  generated_by=${coach.generated_by}  model=${coach.model}`);
  console.log("    answer   :", clip(coach.answer, 320));
  console.log("    citations:", coach.citations?.join(" | ") || "none");

  // 2. Skill gap explanation --------------------------------------------------
  started = Date.now();
  const narrative = await explainGap(user.id, gap);
  console.log(`\n[2] GAP      ${Date.now() - started}ms  generated_by=${narrative.generated_by}  model=${narrative.model}`);
  console.log("    narrative:", clip(narrative.narrative, 320));
  console.log("    gap      :", clip(narrative.identified_gap, 180));
  console.log("    next step:", clip(narrative.next_step, 180));

  // 3. Project recommendations ------------------------------------------------
  started = Date.now();
  const items = matches.map((match) => ({
    id: match.id,
    title: match.title,
    detail: `${match.brief} Closes: ${match.skillNames.join(", ")}. ~${match.est_hours}h.`,
  }));
  const notes = await explainMatches(user.id, "project", items);
  console.log(`\n[3] PROJECT  ${Date.now() - started}ms  generated_by=${notes.generated_by}  model=${notes.model}`);
  const entries = Object.entries(notes.notes);
  if (entries.length === 0) console.log("    no model notes returned");
  for (const [id, note] of entries) {
    console.log(`    ${id}`);
    console.log(`      why  : ${clip(note.why, 200)}`);
    console.log(`      proof: ${clip(note.proof, 140)}`);
  }

  // Persisted run log ---------------------------------------------------------
  console.log("\n=== ai_runs (newest first)");
  const runs = await all<{
    feature: string;
    status: string;
    error: string | null;
    latency_ms: number | null;
    model: string | null;
  }>("SELECT feature, status, error, latency_ms, model FROM ai_runs ORDER BY rowid DESC LIMIT 8");
  if (runs.length === 0) console.log("    (empty)");
  for (const run of runs) {
    console.log(
      `    ${run.feature} | ${run.status} | ${run.latency_ms ?? "-"}ms | ${run.model ?? "-"} | ${clip(run.error, 160)}`,
    );
  }
}

(await main()).catch((error) => {
  console.error("FAILED:", error?.message ?? error);
  process.exit(1);
});
