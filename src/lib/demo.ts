import { all, one, run } from "./db";
import {
  buildGap,
  getProfile,
  getRoadmap,
  latestGap,
  matchProjects,
  planRoadmap,
  recordAttempt,
  saveGap,
  saveProjectRecommendations,
  saveRoadmap,
  toggleTask,
} from "./engine";

/**
 * A judge clicking "Enter demo account" should land on a student who is mid-journey,
 * not an empty shell. Everything here runs through the same deterministic engine the
 * product uses, so the demo state is reproducible and never hand-faked:
 *  - assessment evidence across the question bank (varied, so real gaps remain)
 *  - a gap analysis for the seeded target role
 *  - a roadmap sized to the demo student's weekly hours
 *  - project recommendations that close the top gaps
 *  - a few completed tasks so progress, milestones and the passport are populated
 *
 * Idempotent: it only fills in what is missing, and it is called on demo sign-in.
 */
export async function ensureDemoJourney(userId: string): Promise<void> {
  // Fast path. This runs on every demo sign-in, so it must not redo gap
  // analysis, roadmap planning and task toggles for a student whose journey
  // already exists: over the pooled Postgres connection that turned a single
  // click into several seconds of waiting. One query decides whether anything
  // is actually missing.
  try {
    const state = await one<{ complete: boolean }>(
      `SELECT (
         (SELECT count(*) FROM profiles WHERE user_id = ? AND target_role_id IS NOT NULL AND passport_public = 1) > 0
         AND (SELECT count(*) FROM attempts WHERE user_id = ?) > 0
         AND (SELECT count(*) FROM roadmaps WHERE user_id = ?) > 0
       ) AS complete`,
      [userId, userId, userId],
    );
    const complete = state?.complete === true || Number(state?.complete ?? 0) === 1;
    if (complete) return;
  } catch {
    // An older database may not have every table yet: fall through to the full
    // (idempotent) build rather than failing the sign-in.
  }

  const profile = await getProfile(userId);
  const roleId = profile?.target_role_id;
  if (!profile || !roleId) return;

  // The seeded profile carries a slug, but a passport stays private until it is
  // published (publicPassport requires passport_public = 1). Without this the
  // dashboard would link to a slug that 404s. Idempotent, so it also repairs
  // databases seeded before the flag was set.
  await run("UPDATE profiles SET passport_public = 1 WHERE user_id = ? AND public_slug IS NOT NULL", [userId]);

  const attemptCount = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM attempts WHERE user_id = ?", [userId]))?.n ?? 0;
  if (attemptCount === 0) {
    // Deliberately uneven scores: strong fundamentals, weak advanced topics.
    const ratios = [0.9, 0.75, 0.5, 0.85, 0.4, 0.65, 0.3, 0.8, 0.55, 0.7];
    const skills = await all<{ skill_id: string; total: number }>(
      "SELECT skill_id, COUNT(*) AS total FROM assessment_items GROUP BY skill_id ORDER BY skill_id",
    );
    const results = skills.map((row, index) => {
      const total = Number(row.total) || 1;
      const ratio = ratios[index % ratios.length];
      const correct = Math.max(0, Math.min(total, Math.round(ratio * total)));
      return { skill_id: row.skill_id, total, correct };
    });
    if (results.length > 0) await recordAttempt(userId, results);
  }

  const gap = await buildGap(userId, roleId);
  const existingGap = await latestGap(userId);
  const gapId = existingGap?.id ?? await saveGap(userId, gap);

  if (!await getRoadmap(userId)) {
    const phases = await planRoadmap(gap, profile.weekly_hours, profile.timeline_weeks);
    const roadmapId = await saveRoadmap(userId, roleId, gapId, profile.weekly_hours, profile.timeline_weeks, phases, {
      generated_by: "rules",
      model: "",
      rationale: `Seeded demo plan: ${profile.weekly_hours} hours a week over ${profile.timeline_weeks} weeks, ordered so prerequisites land before what depends on them.`,
    });

    await saveProjectRecommendations(userId, await matchProjects(userId, roleId, 4));

    // A couple of finished tasks make progress tracking, milestones and the
    // public passport show real movement instead of zeros.
    const firstTasks = await all<{ id: string }>(
      "SELECT id FROM tasks WHERE roadmap_id = ? ORDER BY idx LIMIT 3",
      [roadmapId],
    );
    for (const task of firstTasks) await toggleTask(userId, task.id);
  }
}
