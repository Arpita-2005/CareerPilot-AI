/**
 * Phase 5 — personalisation check.
 *
 * Builds three genuinely different students through the same code path the app
 * uses (profile → interests → skills → gap → roadmap → projects) and asserts the
 * recommendations actually diverge. A rules engine that returns the same advice
 * for an AI/ML aspirant, a full-stack aspirant and an undecided student is not
 * personalised, so this script fails loudly instead of silently proving nothing.
 *
 * Run against a throwaway database so it never touches real student data:
 *
 *   rm -rf /tmp/cp-phase5 && DATA_DIR=/tmp/cp-phase5 npx tsx scripts/personalisation-check.ts
 */
import { one, run } from "../src/lib/db";
import { ensureSeeded } from "../src/lib/seed";
import {
  buildGap,
  getRoadmap,
  matchProjects,
  planRoadmap,
  rankRoles,
  saveGap,
  saveRoadmap,
  upsertSkill,
} from "../src/lib/engine";

await ensureSeeded();

const failures: string[] = [];
function assert(ok: boolean, message: string): void {
  if (!ok) failures.push(message);
}

type RoleRef = { id: string; title: string; interests: string[] };

async function findRole(needle: string): Promise<RoleRef> {
  const row = await one<{ id: string; title: string; interests: string }>(
    "SELECT id, title, interests FROM career_roles WHERE title LIKE ? ORDER BY title LIMIT 1",
    [`%${needle}%`],
  );
  if (!row) throw new Error(`No seeded career role matches "${needle}" — seed data changed`);

  let interests: string[] = [];
  try {
    const parsed: unknown = JSON.parse(row.interests);
    if (Array.isArray(parsed)) {
      interests = parsed.filter((value): value is string => typeof value === "string");
    }
  } catch {
    interests = row.interests
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }
  return { id: row.id, title: row.title, interests };
}

async function requireSkill(skillId: string): Promise<string> {
  const row = await one<{ id: string }>("SELECT id FROM skills WHERE id = ?", [skillId]);
  if (!row) throw new Error(`Unknown skill id "${skillId}" — seed data changed`);
  return skillId;
}

type Spec = {
  key: string;
  name: string;
  degree: string;
  field: string;
  year: number;
  weeklyHours: number;
  goalStatus: string;
  targetRoleId: string | null;
  interests: string[];
  skills: Array<[string, number]>;
};

async function makeStudent(spec: Spec): Promise<string> {
  const id = `usr_p5_${spec.key}`;
  const now = new Date().toISOString();

  // Idempotent: rerunning the check rebuilds the same three students.
  await run("DELETE FROM gap_analyses WHERE user_id = ?", [id]);
  await run("DELETE FROM roadmaps WHERE user_id = ?", [id]);
  await run("DELETE FROM ai_notes WHERE user_id = ?", [id]);
  await run("DELETE FROM attempts WHERE user_id = ?", [id]);
  await run("DELETE FROM users WHERE id = ?", [id]);

  await run(
    "INSERT INTO users (id, email, password_hash, name, is_demo, created_at) VALUES (?, ?, ?, ?, 0, ?)",
    [id, `${spec.key}@phase5.local`, "not-a-real-login", spec.name, now],
  );
  await run("INSERT INTO profiles (user_id, full_name, updated_at, public_slug) VALUES (?, ?, ?, ?)", [
    id,
    spec.name,
    now,
    `phase5-${spec.key}`,
  ]);
  await run(
    `UPDATE profiles
        SET degree = ?, field_of_study = ?, year_of_study = ?, weekly_hours = ?,
            timeline_weeks = 12, target_role_id = ?, goal_status = ?, onboarded = 1, updated_at = ?
      WHERE user_id = ?`,
    [spec.degree, spec.field, spec.year, spec.weeklyHours, spec.targetRoleId, spec.goalStatus, now, id],
  );

  for (const interest of spec.interests) {
    await run("INSERT INTO profile_interests (user_id, interest, weight) VALUES (?, ?, 1) ON CONFLICT (user_id, interest) DO UPDATE SET weight = excluded.weight", [id, interest]);
  }
  for (const [skillId, rating] of spec.skills) {
    await upsertSkill(id, await requireSkill(skillId), { self_rating: rating });
  }
  return id;
}

type Outcome = {
  topRoles: string[];
  readiness: number;
  gaps: string[];
  firstTask: string;
  phaseCount: number;
  projects: string[];
};

async function evaluate(userId: string, roleId: string, weeklyHours: number): Promise<Outcome> {
  const ranked = await rankRoles(userId);
  const gap = await buildGap(userId, roleId);
  const readiness = (gap as unknown as { readiness?: number }).readiness ?? 0;

  const gapId = await saveGap(userId, gap);
  const phases = await planRoadmap(gap, weeklyHours, 12);
  const roadmapId = await saveRoadmap(userId, roleId, gapId, weeklyHours, 12, phases, {
    generated_by: "rules",
    model: "",
    rationale: "phase-5 personalisation check",
  });
  const roadmap = await getRoadmap(userId, roadmapId);
  const projects = await matchProjects(userId, roleId, 3);

  return {
    topRoles: ranked.slice(0, 3).map((role) => role.title),
    readiness,
    gaps: gap.gaps.slice(0, 3).map((item) => item.name),
    firstTask: roadmap?.phases[0]?.tasks[0]?.title ?? "",
    phaseCount: roadmap?.phases.length ?? 0,
    projects: projects.map((project) => project.title),
  };
}

const mlRole = await findRole("ML");
const webRole = await findRole("Full");

const aiml = await makeStudent({
  key: "aiml",
  name: "AI/ML Aspirant",
  degree: "B.Tech",
  field: "Computer Science",
  year: 3,
  weeklyHours: 12,
  goalStatus: "decided",
  targetRoleId: mlRole.id,
  interests: mlRole.interests.slice(0, 3),
  skills: [
    ["python", 3],
    ["sql", 2],
    ["git", 2],
  ],
});

const fullstack = await makeStudent({
  key: "fullstack",
  name: "Full Stack Aspirant",
  degree: "BCA",
  field: "Information Technology",
  year: 2,
  weeklyHours: 18,
  goalStatus: "decided",
  targetRoleId: webRole.id,
  interests: webRole.interests.slice(0, 3),
  skills: [
    ["javascript", 3],
    ["react", 3],
    ["html_css", 3],
    ["git", 2],
  ],
});

const undecided = await makeStudent({
  key: "undecided",
  name: "Undecided Student",
  degree: "B.Sc",
  field: "Mathematics",
  year: 1,
  weeklyHours: 8,
  goalStatus: "unsure",
  targetRoleId: null,
  interests: [...mlRole.interests.slice(0, 1), ...webRole.interests.slice(0, 1)],
  skills: [
    ["python", 1],
    ["git", 1],
  ],
});

const a = await evaluate(aiml, mlRole.id, 12);
const b = await evaluate(fullstack, webRole.id, 18);

// The undecided student has no target role yet: the app recommends first, then plans.
const undecidedTop = (await rankRoles(undecided))[0];
const c = await evaluate(undecided, undecidedTop.id, 8);

function report(label: string, target: string, outcome: Outcome): void {
  console.log(`\n${label}  (target: ${target})`);
  console.log(`  readiness      ${outcome.readiness}/100`);
  console.log(`  top careers    ${outcome.topRoles.join(" | ") || "none"}`);
  console.log(`  top gaps       ${outcome.gaps.join(" | ") || "none"}`);
  console.log(`  first task     ${outcome.firstTask || "none"}`);
  console.log(`  roadmap phases ${outcome.phaseCount}`);
  console.log(`  projects       ${outcome.projects.join(" | ") || "none"}`);
}

console.log("CareerPilot AI — Phase 5 personalisation check");
report("A · AI/ML aspirant", mlRole.title, a);
report("B · Full Stack aspirant", webRole.title, b);
report("C · Undecided student", undecidedTop?.title ?? "no recommendation", c);

// A and B must not be handed the same plan.
assert(a.topRoles[0] !== b.topRoles[0], "AI/ML and Full Stack students got the same top career");
assert(a.topRoles.includes(mlRole.title), "AI/ML aspirant's top 3 omits the AI/ML role");
assert(b.topRoles.includes(webRole.title), "Full Stack aspirant's top 3 omits the Full Stack role");
assert(a.gaps.join("|") !== b.gaps.join("|"), "AI/ML and Full Stack students got identical skill gaps");
assert(a.firstTask !== b.firstTask, "AI/ML and Full Stack students start with the same roadmap task");

// The undecided student must still get a real, non-empty plan.
assert(c.topRoles.length > 0, "Undecided student received no career recommendations");
assert(c.gaps.length > 0, "Undecided student received no skill gaps");
assert(c.firstTask.length > 0, "Undecided student received no roadmap task");
assert(c.phaseCount >= 3, "Undecided student's roadmap has fewer than 3 phases");
assert(
  c.topRoles.join("|") !== a.topRoles.join("|"),
  "Undecided student's recommendations duplicate the AI/ML aspirant's",
);

if (failures.length > 0) {
  console.error(`\nFAIL — ${failures.length} personalisation problem(s):`);
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}

console.log("\nPASS — all three profiles received materially different, non-empty plans.");
