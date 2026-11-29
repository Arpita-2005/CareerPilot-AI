import { all, one, run, tx, uid, nowIso, parseJson } from "./db";

/**
 * Deterministic career engine.
 *
 * Every recommendation the product shows is computed here first from the curated
 * taxonomy: role fit, readiness, gap priorities, roadmap sequencing and project
 * matching. The AI layer (see ai.ts) adds explanation and judgement on top of
 * these numbers, which is what keeps advice consistent, reproducible and
 * available even when no model key is configured.
 */

export type Profile = {
  user_id: string;
  full_name: string;
  education_level: string;
  degree: string;
  field_of_study: string;
  year_of_study: number;
  weekly_hours: number;
  timeline_weeks: number;
  target_role_id: string | null;
  goal_status: string;
  onboarded: number;
  public_slug: string | null;
  passport_public: number;
  updated_at: string;
};

export type SkillRow = {
  skill_id: string;
  name: string;
  category: string;
  self_rating: number;
  assessed_level: number | null;
  evidence: number;
  effective_level: number;
};

export type RoleRow = {
  id: string;
  title: string;
  summary: string;
  day_in_life: string;
  salary_band: string;
  demand: string;
  interests: string;
  entry_note: string;
};

export type RoleFit = RoleRow & {
  fit: number;
  interestScore: number;
  coverage: number;
  readiness: number;
  reasons: string[];
  matchedInterests: string[];
  coreGaps: string[];
  skillsHave: number;
  skillsTotal: number;
};

export type GapItem = {
  skill_id: string;
  name: string;
  category: string;
  importance: number;
  required_level: number;
  effective_level: number;
  is_core: boolean;
  priority: number;
};

export type GapAnalysis = {
  role: RoleRow;
  readiness: number;
  coverage: number;
  existing: GapItem[];
  gaps: GapItem[];
  identified_gap: string;
  next_step: string;
  narrative: string;
  generated_by: string;
  model: string;
};

const LEVEL_WORDS = ["none", "beginner", "basic", "working", "strong", "expert"];

export function levelWord(level: number): string {
  const idx = Math.max(0, Math.min(5, Math.round(level)));
  return LEVEL_WORDS[idx];
}

/**
 * Human label for a gap priority score.
 *
 * The engine ranks gaps numerically, but a bare "16" means nothing to a
 * student, so the UI shows a band and keeps the raw score in a tooltip.
 */
export function impactLabel(priority: number): "High" | "Medium" | "Low" {
  if (priority >= 8) return "High";
  if (priority >= 4) return "Medium";
  return "Low";
}

/** Names that are test junk rather than a real student's name. */
const NAME_BLOCKLIST = new Set([
  "hii", "hi", "hey", "hello", "test", "testing", "demo", "user", "student",
  "abc", "abcd", "asdf", "na", "none", "null", "undefined", "admin", "x",
]);

/**
 * First name for greetings, falling back to "there".
 *
 * Profiles created during early testing hold placeholder names such as "hii";
 * every greeting reads through here so the UI never shows them.
 */
export function displayName(...candidates: Array<string | null | undefined>): string {
  for (const candidate of candidates) {
    const clean = (candidate ?? "").trim().replace(/\s+/g, " ");
    if (clean.length < 2) continue;
    const first = clean.split(" ")[0];
    if (first.length < 2 || NAME_BLOCKLIST.has(first.toLowerCase())) continue;
    return first.charAt(0).toUpperCase() + first.slice(1);
  }
  return "there";
}

/* ------------------------------------------------------------------ profile */

export async function getProfile(userId: string): Promise<Profile | undefined> {
  return await one<Profile>("SELECT * FROM profiles WHERE user_id = ?", [userId]);
}

export async function getInterests(userId: string): Promise<Array<{ interest: string; weight: number }>> {
  return await all<{ interest: string; weight: number }>(
    "SELECT interest, weight FROM profile_interests WHERE user_id = ? ORDER BY weight DESC",
    [userId],
  );
}

export async function getSkillRows(userId: string): Promise<SkillRow[]> {
  return await all<SkillRow>(
    `SELECT ps.skill_id, s.name, s.category, ps.self_rating, ps.assessed_level, ps.evidence, ps.effective_level
       FROM profile_skills ps JOIN skills s ON s.id = ps.skill_id
      WHERE ps.user_id = ?
      ORDER BY s.category, s.name`,
    [userId],
  );
}

export async function getSkillLevels(userId: string): Promise<Map<string, SkillRow>> {
  return new Map((await getSkillRows(userId)).map((row) => [row.skill_id, row]));
}

/**
 * Proficiency is evidence-weighted rather than a raw self-rating:
 * a completed assessment outweighs self-report, and shipped project work adds a
 * bounded bonus. This is what makes advice change as the student proves ability.
 */
export function effectiveLevel(selfRating: number, assessed: number | null, evidence: number): number {
  const base = assessed === null ? selfRating : assessed * 0.6 + selfRating * 0.4;
  return Math.max(0, Math.min(5, Math.round((base + Math.min(0.5, evidence * 0.15)) * 100) / 100));
}

export async function upsertSkill(
  userId: string,
  skillId: string,
  patch: { self_rating?: number; assessed_level?: number | null; evidence?: number },
): Promise<void> {
  const existing = await one<{ self_rating: number; assessed_level: number | null; evidence: number }>(
    "SELECT self_rating, assessed_level, evidence FROM profile_skills WHERE user_id = ? AND skill_id = ?",
    [userId, skillId],
  );
  const self = patch.self_rating ?? existing?.self_rating ?? 0;
  const assessed = patch.assessed_level !== undefined ? patch.assessed_level : (existing?.assessed_level ?? null);
  const evidence = patch.evidence ?? existing?.evidence ?? 0;
  const eff = effectiveLevel(self, assessed, evidence);

  await run(
    `INSERT INTO profile_skills (user_id, skill_id, self_rating, assessed_level, evidence, effective_level, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, skill_id) DO UPDATE SET
       self_rating = excluded.self_rating,
       assessed_level = excluded.assessed_level,
       evidence = excluded.evidence,
       effective_level = excluded.effective_level,
       updated_at = excluded.updated_at`,
    [userId, skillId, self, assessed, evidence, eff, nowIso()],
  );
}

export async function recomputeAllLevels(userId: string): Promise<void> {
  const rows = await all<{ skill_id: string; self_rating: number; assessed_level: number | null; evidence: number }>(
    "SELECT skill_id, self_rating, assessed_level, evidence FROM profile_skills WHERE user_id = ?",
    [userId],
  );
  for (const row of rows) {
    await run("UPDATE profile_skills SET effective_level = ? WHERE user_id = ? AND skill_id = ?", [
      effectiveLevel(row.self_rating, row.assessed_level, row.evidence),
      userId,
      row.skill_id,
    ]);
  }
}

/* --------------------------------------------------------------- role fit */

type RoleSkillRow = { skill_id: string; importance: number; required_level: number; is_core: number };

async function roleSkillMap(): Promise<Map<string, RoleSkillRow[]>> {
  const rows = await all<RoleSkillRow & { role_id: string }>(
    "SELECT role_id, skill_id, importance, required_level, is_core FROM role_skills",
  );
  const map = new Map<string, RoleSkillRow[]>();
  for (const row of rows) {
    const list = map.get(row.role_id) ?? [];
    list.push(row);
    map.set(row.role_id, list);
  }
  return map;
}

export function coverageFor(requirements: RoleSkillRow[], levels: Map<string, SkillRow>): number {
  let weight = 0;
  let earned = 0;
  for (const req of requirements) {
    weight += req.importance;
    const level = levels.get(req.skill_id)?.effective_level ?? 0;
    earned += req.importance * Math.min(1, level / Math.max(1, req.required_level));
  }
  return weight === 0 ? 0 : earned / weight;
}

/**
 * Readiness is deliberately NOT driven by clicking roadmap checkboxes.
 *
 * Task completion is reported as "plan momentum" but carries no score: ticking a
 * box is a planning action, not evidence of ability. The number is built only
 * from things a student can actually prove:
 *   coverage    - requirement weight covered by current effective levels
 *   proficiency - how much of that coverage is *demonstrated* by a scored
 *                 assessment (self-reported levels only earn half credit)
 *   evidence    - shipped projects that exercise the target role's own skills
 */
export type ReadinessPart = {
  key: "coverage" | "proficiency" | "evidence" | "momentum";
  label: string;
  weight: number;
  value: number;
  points: number;
  note: string;
  scored: boolean;
};

export type ReadinessBreakdown = {
  readiness: number;
  coverage: number;
  proof: number;
  proficiency: number;
  evidence: number;
  momentum: number;
  parts: ReadinessPart[];
};

function proficiencyScore(requirements: RoleSkillRow[], levels: Map<string, SkillRow>): number {
  let weight = 0;
  let earned = 0;
  for (const req of requirements) {
    weight += req.importance;
    const row = levels.get(req.skill_id);
    const level = row?.effective_level ?? 0;
    const ratio = Math.min(1, level / Math.max(1, req.required_level));
    const assessed = row?.assessed_level ?? null;
    const demonstrated = assessed !== null && assessed > 0;
    earned += req.importance * ratio * (demonstrated ? 1 : 0.5);
  }
  return weight === 0 ? 0 : earned / weight;
}

async function evidenceScore(userId: string, requirements: RoleSkillRow[]): Promise<number> {
  const wanted = new Set(requirements.map((req) => req.skill_id));
  if (wanted.size === 0) return 0;
  // Only shipped work with a public link is evidence. "Plan it" and "Building"
  // are intentions, and skills is stored as JSON, not a comma list.
  const built = await all<{ skills: string }>(
    `SELECT p.skills AS skills
       FROM project_recs r JOIN projects p ON p.id = r.project_id
      WHERE r.user_id = ? AND r.status = 'built'
        AND COALESCE(r.evidence_url, '') <> ''`,
    [userId],
  );
  const covering = built.filter((row) =>
    parseJson<string[]>(row.skills, []).some((skill) => wanted.has(skill)),
  ).length;
  return Math.min(1, covering / 3);
}

/** Reported to the student for motivation; intentionally excluded from readiness. */
async function momentumScore(userId: string): Promise<number> {
  const total = await one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM tasks WHERE roadmap_id IN (SELECT id FROM roadmaps WHERE user_id = ?)",
    [userId],
  );
  const done = await one<{ n: number }>(
    "SELECT COUNT(*) AS n FROM tasks WHERE roadmap_id IN (SELECT id FROM roadmaps WHERE user_id = ?) AND status = 'done'",
    [userId],
  );
  const allTasks = total?.n ?? 0;
  if (allTasks === 0) return 0;
  return Math.min(1, (done?.n ?? 0) / allTasks);
}

export async function readinessFor(userId: string, roleId: string): Promise<ReadinessBreakdown> {
  const requirements = (await roleSkillMap()).get(roleId) ?? [];
  const levels = await getSkillLevels(userId);
  const coverage = coverageFor(requirements, levels);
  const proficiency = proficiencyScore(requirements, levels);
  const evidence = await evidenceScore(userId, requirements);
  const momentum = await momentumScore(userId);

  const readiness = Math.round((0.55 * coverage + 0.3 * proficiency + 0.15 * evidence) * 100);

  const parts: ReadinessPart[] = [
    {
      key: "coverage",
      label: "Skill coverage",
      weight: 0.55,
      value: Math.round(coverage * 100),
      points: Math.round(0.55 * coverage * 100),
      note: "How much of the role's required skill weight your current levels already cover.",
      scored: true,
    },
    {
      key: "proficiency",
      label: "Demonstrated proficiency",
      weight: 0.3,
      value: Math.round(proficiency * 100),
      points: Math.round(0.3 * proficiency * 100),
      note: "Skills you scored in an assessment count in full; self-reported levels earn half credit.",
      scored: true,
    },
    {
      key: "evidence",
      label: "Project evidence",
      weight: 0.15,
      value: Math.round(evidence * 100),
      points: Math.round(0.15 * evidence * 100),
      note: "Shipped projects whose skills match this role — up to three count, at 5 points each.",
      scored: true,
    },
    {
      key: "momentum",
      label: "Plan momentum",
      weight: 0,
      value: Math.round(momentum * 100),
      points: 0,
      note: "Roadmap tasks you have completed. Shown for progress, but it never raises readiness.",
      scored: false,
    },
  ];

  return { readiness, coverage, proof: evidence, proficiency, evidence, momentum, parts };
}

export async function rankRoles(userId: string): Promise<RoleFit[]> {
  const profile = await getProfile(userId);
  const interests = await getInterests(userId);
  const interestWeights = new Map(interests.map((row) => [row.interest, row.weight]));
  const levels = await getSkillLevels(userId);
  const requirements = await roleSkillMap();
  const roles = await all<RoleRow>("SELECT * FROM career_roles ORDER BY title");

  const fits = (await Promise.all(roles.map(async (role) => {
    const roleInterests = role.interests.split(",").map((s) => s.trim()).filter(Boolean);
    const matched = roleInterests.filter((tag) => interestWeights.has(tag));
    const interestScore =
      roleInterests.length === 0
        ? 0
        : matched.reduce((sum, tag) => sum + (interestWeights.get(tag) ?? 0), 0) / roleInterests.length;

    const reqs = requirements.get(role.id) ?? [];
    const coverage = coverageFor(reqs, levels);
    const { readiness } = await readinessFor(userId, role.id);

    const coreGaps = (await Promise.all(reqs
      .filter((req) => req.is_core === 1 && (levels.get(req.skill_id)?.effective_level ?? 0) < req.required_level)
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 3)
      .map(async (req) => await nameOfSkill(req.skill_id))));

    const have = reqs.filter((req) => (levels.get(req.skill_id)?.effective_level ?? 0) >= req.required_level * 0.8).length;

    // Interest fit dominates until the student has real evidence, then readiness matters more.
    const evidenceWeight = Math.min(0.45, levels.size * 0.03);
    const fit = Math.round(
      (interestScore * (1 - evidenceWeight) + coverage * evidenceWeight * 1.6 + readiness / 100 * 0.15) * 100,
    );

    const reasons: string[] = [];
    if (matched.length > 0) reasons.push(`Matches your interest in ${matched.map(prettyInterest).join(", ")}`);
    if (have > 0) reasons.push(`${have} of ${reqs.length} required skills already at or near the expected level`);
    if (coreGaps.length > 0) reasons.push(`Needs work on ${coreGaps.join(", ")}`);
    if (profile?.goal_status === "unsure") reasons.push("Explorable at your current stage — no prior experience required");
    if (reasons.length === 0) reasons.push("Broad entry-level demand, good starting point if you are still exploring");

    return {
      ...role,
      fit: Math.max(0, Math.min(100, fit)),
      interestScore,
      // Percentage, not a 0-1 fraction: every page prints this with a "%" sign.
      coverage: Math.round(coverage * 100),
      readiness,
      reasons,
      matchedInterests: matched,
      coreGaps,
      skillsHave: have,
      skillsTotal: reqs.length,
    };
  })));

  return fits.sort((a, b) => b.fit - a.fit);
}

const skillNameCache = new Map<string, string>();
export async function nameOfSkill(skillId: string): Promise<string> {
  if (!skillNameCache.has(skillId)) {
    const row = await one<{ name: string }>("SELECT name FROM skills WHERE id = ?", [skillId]);
    skillNameCache.set(skillId, row?.name ?? skillId);
  }
  return skillNameCache.get(skillId) ?? skillId;
}

const INTEREST_LABELS: Record<string, string> = {
  ai: "artificial intelligence",
  ml: "machine learning",
  data: "data",
  web: "web development",
  mobile: "mobile apps",
  cloud: "cloud and infrastructure",
  security: "security",
  design: "design",
  product: "product thinking",
  math: "mathematics",
  research: "research",
  problem_solving: "problem solving",
  systems: "systems and performance",
  testing: "testing and quality",
};

export function prettyInterest(tag: string): string {
  return INTEREST_LABELS[tag] ?? tag.replace(/_/g, " ");
}

/* ------------------------------------------------------------- gap analysis */

/**
 * Skills the student has a completed roadmap task for.
 *
 * Ticking a task means "I studied this", not "I can do this". The gaps page uses
 * this set to show "Learned, verify with a quick quiz" instead of pretending the
 * level moved, and only a passed skill check changes the level itself.
 */
export async function learnedSkillIds(userId: string): Promise<Set<string>> {
  const rows = await all<{ skill_id: string }>(
    `SELECT DISTINCT skill_id FROM tasks
      WHERE roadmap_id IN (SELECT id FROM roadmaps WHERE user_id = ?)
        AND status = 'done' AND skill_id IS NOT NULL`,
    [userId],
  );
  return new Set(rows.map((row) => row.skill_id));
}

export async function buildGap(userId: string, roleId: string): Promise<GapAnalysis> {
  const role = await one<RoleRow>("SELECT * FROM career_roles WHERE id = ?", [roleId]);
  if (!role) throw new Error(`Unknown role: ${roleId}`);

  const levels = await getSkillLevels(userId);
  const reqs = (await roleSkillMap()).get(roleId) ?? [];

  const items: GapItem[] = (await Promise.all(reqs.map(async (req) => {
    const level = levels.get(req.skill_id)?.effective_level ?? 0;
    const deficit = Math.max(0, req.required_level - level);
    return {
      skill_id: req.skill_id,
      name: await nameOfSkill(req.skill_id),
      category: (await one<{ category: string }>("SELECT category FROM skills WHERE id = ?", [req.skill_id]))?.category ?? "General",
      importance: req.importance,
      required_level: req.required_level,
      effective_level: level,
      is_core: req.is_core === 1,
      priority: Math.round(req.importance * deficit * 10) / 10,
    };
  })));

  const existing = items
    .filter((item) => item.effective_level >= item.required_level * 0.8)
    .sort((a, b) => b.importance - a.importance);

  const gaps = items
    .filter((item) => item.effective_level < item.required_level * 0.8)
    .sort((a, b) => b.priority - a.priority || b.importance - a.importance);

  const { readiness, coverage } = await readinessFor(userId, roleId);

  const topGaps = gaps.slice(0, 3);
  const strongest = existing[0];
  const identified_gap =
    gaps.length === 0
      ? `You already cover every skill ${role.title} expects. The remaining work is proof: ship a project and rehearse interviews.`
      : `${gaps.length} of ${items.length} skills for ${role.title} sit below the expected level${
          strongest ? `, even though ${strongest.name} is already there` : ""
        }. The highest-impact gaps are ${topGaps.map((g) => `${g.name} (${levelWord(g.effective_level)} → ${levelWord(g.required_level)})`).join(", ")}.`;

  const first = gaps[0];
  const resource = first ? await resourceForSkill(first.skill_id) : undefined;
  const next_step = first
    ? `Start with ${first.name}: target ${levelWord(first.required_level)} level${
        resource ? ` using ${resource.title} (${resource.provider})` : ""
      }, then prove it with the matched project.`
    : `Build one portfolio project that uses ${existing.slice(0, 3).map((e) => e.name).join(", ") || "your core skills"} and write it up.`;

  return {
    role,
    readiness,
    coverage: Math.round(coverage * 100),
    existing,
    gaps,
    identified_gap,
    next_step,
    narrative: "",
    generated_by: "rules",
    model: "",
  };
}

export async function resourceForSkill(skillId: string): Promise<{ title: string; provider: string; url: string; type: string } | undefined> {
  return await one<{ title: string; provider: string; url: string; type: string }>(
    "SELECT title, provider, url, type FROM resources WHERE skill_id = ? ORDER BY level ASC LIMIT 1",
    [skillId],
  );
}

export async function resourcesForSkill(skillId: string): Promise<Array<{ title: string; provider: string; url: string; type: string; level: number }>> {
  return await all<{ title: string; provider: string; url: string; type: string; level: number }>(
    "SELECT title, provider, url, type, level FROM resources WHERE skill_id = ? ORDER BY level ASC LIMIT 4",
    [skillId],
  );
}

export async function saveGap(userId: string, gap: GapAnalysis): Promise<string> {
  const previous = await one<{ version: number }>(
    "SELECT version FROM gap_analyses WHERE user_id = ? AND role_id = ? ORDER BY version DESC LIMIT 1",
    [userId, gap.role.id],
  );
  const id = uid("gap");
  await run(
    `INSERT INTO gap_analyses (id, user_id, role_id, readiness, existing, gaps, identified_gap, next_step, narrative, generated_by, model, version, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      userId,
      gap.role.id,
      gap.readiness,
      JSON.stringify(gap.existing),
      JSON.stringify(gap.gaps),
      gap.identified_gap,
      gap.next_step,
      gap.narrative,
      gap.generated_by,
      gap.model,
      (previous?.version ?? 0) + 1,
      nowIso(),
    ],
  );
  return id;
}

export async function latestGap(userId: string): Promise<(GapAnalysis & { id: string; created_at: string }) | undefined> {
  const row = await one<{
    id: string;
    role_id: string;
    readiness: number;
    existing: string;
    gaps: string;
    identified_gap: string;
    next_step: string;
    narrative: string;
    generated_by: string;
    model: string;
    created_at: string;
  }>("SELECT * FROM gap_analyses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1", [userId]);
  if (!row) return undefined;
  const role = await one<RoleRow>("SELECT * FROM career_roles WHERE id = ?", [row.role_id]);
  if (!role) return undefined;
  const coverage = (await readinessFor(userId, row.role_id)).coverage;
  return {
    id: row.id,
    role,
    readiness: row.readiness,
    coverage: Math.round(coverage * 100),
    existing: parseJson<GapItem[]>(row.existing, []),
    gaps: parseJson<GapItem[]>(row.gaps, []),
    identified_gap: row.identified_gap,
    next_step: row.next_step,
    narrative: row.narrative,
    generated_by: row.generated_by,
    model: row.model,
    created_at: row.created_at,
  };
}

/* ------------------------------------------------------------- roadmap plan */

export type PlannedTask = {
  title: string;
  description: string;
  skill_id: string | null;
  est_hours: number;
  resource_title: string;
  resource_url: string;
};

export type PlannedPhase = {
  idx: number;
  title: string;
  week_start: number;
  week_end: number;
  focus: string;
  objective: string;
  tasks: PlannedTask[];
  milestone: { title: string; criteria: string };
};

const PHASE_TITLES = ["Foundations", "Core capability", "Applied depth", "Portfolio proof", "Interview readiness"];

async function prereqDepth(skillId: string, seen = new Set<string>()): Promise<number> {
  if (seen.has(skillId)) return 0;
  seen.add(skillId);
  const prereqs = await all<{ prereq_id: string }>("SELECT prereq_id FROM skill_prereqs WHERE skill_id = ?", [skillId]);
  if (prereqs.length === 0) return 0;
  return 1 + Math.max(...(await Promise.all(prereqs.map(async (p) => await prereqDepth(p.prereq_id, seen)))));
}

/**
 * Turns a gap list into a time-boxed plan. Ordering respects the prerequisite
 * graph before role importance, and the hour budget is the student's real
 * availability (weekly_hours x timeline_weeks), so the plan is achievable.
 */
export async function planRoadmap(gap: GapAnalysis, weeklyHours: number, timelineWeeks: number): Promise<PlannedPhase[]> {
  const ordered = (await Promise.all([...gap.gaps]
    .map(async (item) => ({ ...item, depth: await prereqDepth(item.skill_id) }))))
    .sort((a, b) => a.depth - b.depth || b.priority - a.priority);

  const phaseCount = Math.max(3, Math.min(5, Math.round(timelineWeeks / 3)));
  const weeksPer = Math.max(1, Math.floor(timelineWeeks / phaseCount));
  const totalBudget = weeklyHours * timelineWeeks;

  // Reserve ~15% of the budget for review and portfolio work.
  const learningBudget = Math.max(6, totalBudget * 0.85);
  const perSkill = ordered.length > 0 ? learningBudget / ordered.length : 0;

  const phases: PlannedPhase[] = Array.from({ length: phaseCount }, (_, idx) => {
    const week_start = idx * weeksPer + 1;
    const week_end = idx === phaseCount - 1 ? timelineWeeks : (idx + 1) * weeksPer;
    return {
      idx,
      title: `Phase ${idx + 1} — ${PHASE_TITLES[idx] ?? "Growth"}`,
      week_start,
      week_end,
      focus: "",
      objective: "",
      tasks: [],
      milestone: { title: "", criteria: "" },
    };
  });

  if (ordered.length === 0) {
    // Everything is already covered: the plan becomes proof-of-work + interview prep.
    phases[0].focus = "Prove your existing skills";
    phases[0].objective = "Convert existing ability into portfolio evidence.";
    phases[0].tasks.push({
      title: "Ship the recommended portfolio project",
      description: "Pick the top matched project, build it end to end and publish it with a README.",
      skill_id: null,
      est_hours: Math.min(20, Math.round(weeklyHours * weeksPer * 0.6)),
      resource_title: "",
      resource_url: "",
    });
    phases[0].milestone = { title: "Project published", criteria: "Public repository or live link shared in your passport." };
    if (phases[1]) {
      phases[1].focus = "Interview readiness";
      phases[1].objective = "Practise role-specific questions using your own projects as evidence.";
      phases[1].tasks.push({
        title: "Run 3 mock interview sessions",
        description: "Answer the generated questions out loud, then score yourself against the rubric.",
        skill_id: null,
        est_hours: Math.max(2, Math.round(weeklyHours * weeksPer * 0.5)),
        resource_title: "",
        resource_url: "",
      });
      phases[1].milestone = { title: "Interview rehearsal done", criteria: "Three answers written and scored above 3/5." };
    }
    return phases;
  }

  // Distribute gap skills across phases, respecting order and phase capacity.
  let cursor = 0;
  for (let idx = 0; idx < phases.length && cursor < ordered.length; idx += 1) {
    const phase = phases[idx];
    const phaseWeeks = phase.week_end - phase.week_start + 1;
    const capacity = Math.max(4, weeklyHours * phaseWeeks * 0.85);
    let used = 0;
    const skillsHere: GapItem[] = [];

    while (cursor < ordered.length && used < capacity * 0.7) {
      const skill = ordered[cursor];
      const cost = Math.max(2, Math.min(perSkill, capacity - used));
      if (used + cost > capacity && skillsHere.length > 0) break;
      skillsHere.push(skill);
      used += cost;
      cursor += 1;
      if (skillsHere.length >= 3) break;
    }

    if (skillsHere.length === 0 && cursor < ordered.length) {
      skillsHere.push(ordered[cursor]);
      used += Math.max(2, perSkill);
      cursor += 1;
    }

    // `used` is this phase's total teaching budget (already inside the 0.85
    // learning share). Split it across the phase's skills so learn + practise
    // never exceed it, and let the review block come out of the 15% reserve.
    const perSkillHours = Math.max(2, Math.round(used / Math.max(1, skillsHere.length)));

    for (const skill of skillsHere) {
      const resource = await resourceForSkill(skill.skill_id);
      const learnHours = Math.max(1, Math.round(perSkillHours * 0.65));
      const practiseHours = Math.max(1, perSkillHours - learnHours);
      phase.tasks.push({
        title: `Learn ${skill.name} to ${levelWord(skill.required_level)} level`,
        description: `Work through the core material for ${skill.name} and take notes you could explain to someone else. Current level: ${levelWord(
          skill.effective_level,
        )}, target: ${levelWord(skill.required_level)}.`,
        skill_id: skill.skill_id,
        est_hours: learnHours,
        resource_title: resource?.title ?? "",
        resource_url: resource?.url ?? "",
      });
      phase.tasks.push({
        title: `Practise ${skill.name} with 3 exercises`,
        description: `Apply ${skill.name} on small problems, then take the 3-question skill check to confirm the level moved.`,
        skill_id: skill.skill_id,
        est_hours: practiseHours,
        resource_title: "",
        resource_url: "",
      });
    }

    // Review buffer, paid for by the 15% of the budget kept out of `learningBudget`.
    phase.tasks.push({
      title: `Review and consolidate (${phase.title.split("— ")[1] ?? "phase"})`,
      description: "Revisit weak spots, update your skill ratings honestly and note what changed.",
      skill_id: null,
      est_hours: Math.max(1, Math.round(weeklyHours * phaseWeeks * 0.15)),
      resource_title: "",
      resource_url: "",
    });

    phase.focus = skillsHere.map((s) => s.name).join(", ");
    phase.objective = `Reach ${levelWord(Math.max(...skillsHere.map((s) => s.required_level)))} level in ${skillsHere
      .map((s) => s.name)
      .join(" and ")}.`;
    phase.milestone = {
      title: `${skillsHere[0].name} at ${levelWord(skillsHere[0].required_level)} level`,
      criteria: `Assessment score confirms ${skillsHere[0].name} at ${levelWord(skillsHere[0].required_level)} or above, and at least one exercise is published.`,
    };
  }

  // Any skills that did not fit are appended to the final phase so nothing is lost.
  if (cursor < ordered.length) {
    const last = phases[phases.length - 1];
    for (const skill of ordered.slice(cursor)) {
      const resource = await resourceForSkill(skill.skill_id);
      last.tasks.push({
        title: `Continue ${skill.name} after this plan`,
        description: `This skill did not fit your ${timelineWeeks}-week window. Keep it queued at ${levelWord(
          skill.required_level,
        )} level.`,
        skill_id: skill.skill_id,
        est_hours: 2,
        resource_title: resource?.title ?? "",
        resource_url: resource?.url ?? "",
      });
    }
  }

  return phases;
}

export type RoadmapView = {
  id: string;
  role: RoleRow;
  weekly_hours: number;
  timeline_weeks: number;
  version: number;
  generated_by: string;
  model: string;
  rationale: string;
  created_at: string;
  phases: Array<{
    id: string;
    idx: number;
    title: string;
    week_start: number;
    week_end: number;
    focus: string;
    objective: string;
    milestone: { title: string; criteria: string; achieved_at: string | null } | null;
    tasks: Array<{
      id: string;
      title: string;
      description: string;
      skill_id: string | null;
      est_hours: number;
      resource_title: string;
      resource_url: string;
      status: string;
      completed_at: string | null;
    }>;
  }>;
  totals: { tasks: number; done: number; hours: number; hoursDone: number };
};

export async function saveRoadmap(
  userId: string,
  roleId: string,
  gapId: string | null,
  weeklyHours: number,
  timelineWeeks: number,
  phases: PlannedPhase[],
  meta: { generated_by: string; model: string; rationale: string },
): Promise<string> {
  const previous = await one<{ version: number }>(
    "SELECT version FROM roadmaps WHERE user_id = ? AND role_id = ? ORDER BY version DESC LIMIT 1",
    [userId, roleId],
  );
  const roadmapId = uid("rm");
  await tx(async () => {
    await run(
      `INSERT INTO roadmaps (id, user_id, role_id, gap_id, weekly_hours, timeline_weeks, version, generated_by, model, rationale, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        roadmapId,
        userId,
        roleId,
        gapId,
        weeklyHours,
        timelineWeeks,
        (previous?.version ?? 0) + 1,
        meta.generated_by,
        meta.model,
        meta.rationale,
        nowIso(),
      ],
    );
    for (const phase of phases) {
      const phaseId = uid("ph");
      await run(
        "INSERT INTO phases (id, roadmap_id, idx, title, week_start, week_end, focus, objective) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [phaseId, roadmapId, phase.idx, phase.title, phase.week_start, phase.week_end, phase.focus, phase.objective],
      );
      for (const [taskIdx, task] of phase.tasks.entries()) {
        await run(
          `INSERT INTO tasks (id, roadmap_id, phase_id, idx, title, description, skill_id, est_hours, resource_title, resource_url, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'todo')`,
          [
            uid("tk"),
            roadmapId,
            phaseId,
            taskIdx,
            task.title,
            task.description,
            task.skill_id,
            task.est_hours,
            task.resource_title,
            task.resource_url,
          ],
        );
      }
      await run("INSERT INTO milestones (id, roadmap_id, phase_id, title, criteria) VALUES (?, ?, ?, ?, ?)", [
        uid("ms"),
        roadmapId,
        phaseId,
        phase.milestone.title || `Phase ${phase.idx + 1} complete`,
        phase.milestone.criteria || "All tasks in this phase are done.",
      ]);
    }
  });
  return roadmapId;
}

export async function getRoadmap(userId: string, roadmapId?: string): Promise<RoadmapView | undefined> {
  const roadmap = roadmapId
    ? await one<{ id: string; role_id: string; weekly_hours: number; timeline_weeks: number; version: number; generated_by: string; model: string; rationale: string; created_at: string }>(
        "SELECT * FROM roadmaps WHERE id = ? AND user_id = ?",
        [roadmapId, userId],
      )
    : await one<{ id: string; role_id: string; weekly_hours: number; timeline_weeks: number; version: number; generated_by: string; model: string; rationale: string; created_at: string }>(
        "SELECT * FROM roadmaps WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
        [userId],
      );
  if (!roadmap) return undefined;
  const role = await one<RoleRow>("SELECT * FROM career_roles WHERE id = ?", [roadmap.role_id]);
  if (!role) return undefined;

  const phaseRows = await all<{ id: string; idx: number; title: string; week_start: number; week_end: number; focus: string; objective: string }>(
    "SELECT * FROM phases WHERE roadmap_id = ? ORDER BY idx",
    [roadmap.id],
  );
  const milestones = await all<{ phase_id: string; title: string; criteria: string; achieved_at: string | null }>(
    "SELECT phase_id, title, criteria, achieved_at FROM milestones WHERE roadmap_id = ?",
    [roadmap.id],
  );

  const phases = (await Promise.all(phaseRows.map(async (phase) => {
    const tasks = await all<{
      id: string;
      title: string;
      description: string;
      skill_id: string | null;
      est_hours: number;
      resource_title: string;
      resource_url: string;
      status: string;
      completed_at: string | null;
    }>(
      "SELECT id, title, description, skill_id, est_hours, resource_title, resource_url, status, completed_at FROM tasks WHERE phase_id = ? ORDER BY idx",
      [phase.id],
    );
    const milestone = milestones.find((m) => m.phase_id === phase.id) ?? null;
    return { ...phase, tasks, milestone };
  })));

  const allTasks = phases.flatMap((p) => p.tasks);
  return {
    ...roadmap,
    role,
    phases,
    totals: {
      tasks: allTasks.length,
      done: allTasks.filter((t) => t.status === "done").length,
      hours: Math.round(allTasks.reduce((sum, t) => sum + t.est_hours, 0)),
      hoursDone: Math.round(allTasks.filter((t) => t.status === "done").reduce((sum, t) => sum + t.est_hours, 0)),
    },
  };
}

/* ------------------------------------------------------------ re-plan diff */

export type ReplanDiff = {
  reason: string;
  summary: string[];
  added: string[];
  removed: string[];
  moved: Array<{ task: string; from: string; to: string }>;
  weeks: Array<{ phase: string; before: string; after: string }>;
};

export function diffRoadmaps(before: RoadmapView | undefined, after: RoadmapView, reason: string): ReplanDiff {
  if (!before) {
    return {
      reason,
      summary: [`Created a ${after.timeline_weeks}-week plan with ${after.totals.tasks} tasks.`],
      added: after.phases.flatMap((p) => p.tasks.map((t) => t.title)),
      removed: [],
      moved: [],
      weeks: [],
    };
  }

  const beforeTasks = new Map(before.phases.flatMap((p) => p.tasks.map((t) => [t.title, p.title] as const)));
  const afterTasks = new Map(after.phases.flatMap((p) => p.tasks.map((t) => [t.title, p.title] as const)));

  const added = [...afterTasks.keys()].filter((title) => !beforeTasks.has(title));
  const removed = [...beforeTasks.keys()].filter((title) => !afterTasks.has(title));
  const moved: ReplanDiff["moved"] = [];
  for (const [title, phase] of afterTasks) {
    const previous = beforeTasks.get(title);
    if (previous && previous !== phase) moved.push({ task: title, from: previous, to: phase });
  }

  const weeks: ReplanDiff["weeks"] = [];
  const count = Math.max(before.phases.length, after.phases.length);
  for (let i = 0; i < count; i += 1) {
    const b = before.phases[i];
    const a = after.phases[i];
    if (b && a && (b.week_start !== a.week_start || b.week_end !== a.week_end)) {
      weeks.push({
        phase: a.title,
        before: `weeks ${b.week_start}–${b.week_end}`,
        after: `weeks ${a.week_start}–${a.week_end}`,
      });
    }
  }

  const summary: string[] = [];
  summary.push(
    `Plan regenerated for ${after.weekly_hours}h/week over ${after.timeline_weeks} weeks (${after.phases.length} phases, ${after.totals.tasks} tasks).`,
  );
  if (moved.length > 0) summary.push(`${moved.length} task(s) moved to a different phase to respect the prerequisite order.`);
  if (removed.length > 0) summary.push(`${removed.length} task(s) dropped because that skill is no longer a gap.`);
  if (added.length > 0) summary.push(`${added.length} new task(s) added to cover newly identified gaps.`);
  if (weeks.length > 0) summary.push(`Phase boundaries shifted so the workload still fits your weekly availability.`);
  if (summary.length === 1) summary.push("Sequencing is unchanged, but the pacing reflects your new availability.");

  return { reason, summary, added, removed, moved, weeks };
}

export async function saveRevision(roadmapId: string, diff: ReplanDiff): Promise<void> {
  await run("INSERT INTO roadmap_revisions (id, roadmap_id, reason, diff, created_at) VALUES (?, ?, ?, ?, ?)", [
    uid("rev"),
    roadmapId,
    diff.reason,
    JSON.stringify(diff),
    nowIso(),
  ]);
}

export async function latestRevision(roadmapId: string): Promise<(ReplanDiff & { created_at: string }) | undefined> {
  const row = await one<{ diff: string; created_at: string }>(
    "SELECT diff, created_at FROM roadmap_revisions WHERE roadmap_id = ? ORDER BY created_at DESC LIMIT 1",
    [roadmapId],
  );
  if (!row) return undefined;
  const diff = parseJson<ReplanDiff>(row.diff, {
    reason: "",
    summary: [],
    added: [],
    removed: [],
    moved: [],
    weeks: [],
  });
  return { ...diff, created_at: row.created_at };
}

/* ---------------------------------------------------------------- projects */

export type ProjectMatch = {
  id: string;
  title: string;
  brief: string;
  level: number;
  skills: string[];
  skillNames: string[];
  deliverables: string[];
  rubric: string[];
  est_hours: number;
  portfolio_blurb: string;
  checklist: string[];
  judging: string;
  fallback: string;
  rationale: string;
  closes: string[];
  score: number;
  status: string;
  evidence_url: string | null;
  reflection: string | null;
};

export async function matchProjects(userId: string, roleId: string, limit = 3): Promise<ProjectMatch[]> {
  const levels = await getSkillLevels(userId);
  const gap = await buildGap(userId, roleId);
  const gapSkillIds = new Set(gap.gaps.map((g) => g.skill_id));
  const projects = await all<{
    id: string;
    title: string;
    brief: string;
    level: number;
    skills: string;
    deliverables: string;
    rubric: string;
    est_hours: number;
    portfolio_blurb: string;
    role_id: string;
    checklist: string;
    judging: string;
    fallback: string;
  }>("SELECT * FROM projects");

  // Prefer briefs written for this role; legacy generic briefs stay as a fallback.
  const roleProjects = projects.filter((project) => project.role_id === roleId);
  const pool = roleProjects.length > 0 ? roleProjects : projects;

  const recs = await all<{ project_id: string; status: string; evidence_url: string | null; reflection: string | null }>(
    "SELECT project_id, status, evidence_url, reflection FROM project_recs WHERE user_id = ?",
    [userId],
  );
  const statuses = new Map(recs.map((row) => [row.project_id, row]));

  const scored = await Promise.all(pool.map(async (project) => {
    const skillIds = parseJson<string[]>(project.skills, []);
    const closes = skillIds.filter((id) => gapSkillIds.has(id));
    const known = skillIds.filter((id) => (levels.get(id)?.effective_level ?? 0) >= 2).length;
    const avgLevel =
      skillIds.length === 0
        ? 0
        : skillIds.reduce((sum, id) => sum + (levels.get(id)?.effective_level ?? 0), 0) / skillIds.length;
    // Reward projects that close real gaps while staying achievable at the student's level.
    const score = closes.length * 3 + known * 1.5 + (3 - Math.abs(project.level - Math.max(1, Math.round(avgLevel)))) * 2;
    const skillNames = await Promise.all(skillIds.map(nameOfSkill));
    const rationale =
      closes.length > 0
        ? `Closes ${(await Promise.all(closes.map(nameOfSkill))).join(", ")} — the highest-priority gaps for ${gap.role.title}.`
        : `Builds on ${skillNames.slice(0, 2).join(" and ")} you already have, which strengthens your portfolio evidence.`;
    return {
      ...project,
      skills: skillIds,
      skillNames,
      deliverables: parseJson<string[]>(project.deliverables, []),
      rubric: parseJson<string[]>(project.rubric, []),
      checklist: parseJson<string[]>(project.checklist, []),
      judging: project.judging,
      fallback: project.fallback,
      rationale,
      closes: await Promise.all(closes.map(nameOfSkill)),
      score,
      status: statuses.get(project.id)?.status ?? "suggested",
      evidence_url: statuses.get(project.id)?.evidence_url ?? null,
      reflection: statuses.get(project.id)?.reflection ?? null,
    };
  }));

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export async function saveProjectRecommendations(userId: string, matches: ProjectMatch[]): Promise<void> {
  await tx(async () => {
    const existing = await all<{ project_id: string }>("SELECT project_id FROM project_recs WHERE user_id = ?", [userId]);
    const keep = new Set(matches.map((match) => match.id));
    // Drop only briefs that are no longer recommended: a shipped project keeps
    // its status, evidence link and reflection across re-plans.
    for (const row of existing) {
      if (!keep.has(row.project_id)) {
        await run("DELETE FROM project_recs WHERE user_id = ? AND project_id = ?", [userId, row.project_id]);
      }
    }
    for (const [idx, match] of matches.entries()) {
      const found = existing.some((row) => row.project_id === match.id);
      if (found) {
        await run("UPDATE project_recs SET rationale = ?, gap_skills = ?, rank = ? WHERE user_id = ? AND project_id = ?", [
          match.rationale,
          JSON.stringify(match.closes),
          idx + 1,
          userId,
          match.id,
        ]);
        continue;
      }
      await run(
        "INSERT INTO project_recs (id, user_id, project_id, rationale, gap_skills, rank, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        [uid("pr"), userId, match.id, match.rationale, JSON.stringify(match.closes), idx + 1, match.status, nowIso()],
      );
    }
  });
}

/* ---------------------------------------------------------------- progress */

export async function toggleTask(userId: string, taskId: string): Promise<{ status: string }> {
  const task = await one<{ id: string; status: string; skill_id: string | null; title: string; roadmap_id: string }>(
    `SELECT t.id, t.status, t.skill_id, t.title, t.roadmap_id FROM tasks t
       JOIN roadmaps r ON r.id = t.roadmap_id
      WHERE t.id = ? AND r.user_id = ?`,
    [taskId, userId],
  );
  if (!task) throw new Error("Task not found");

  const next = task.status === "done" ? "todo" : "done";
  await run("UPDATE tasks SET status = ?, completed_at = ? WHERE id = ?", [next, next === "done" ? nowIso() : null, taskId]);

  if (next === "done") {
    await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      uid("ev"),
      userId,
      "task_done",
      taskId,
      `Completed: ${task.title}`,
      JSON.stringify({ skill_id: task.skill_id }),
      nowIso(),
    ]);

    // Completing work is evidence: it nudges proficiency without faking an assessment.
    if (task.skill_id) {
      const row = await one<{ self_rating: number; assessed_level: number | null; evidence: number }>(
        "SELECT self_rating, assessed_level, evidence FROM profile_skills WHERE user_id = ? AND skill_id = ?",
        [userId, task.skill_id],
      );
      if (row) await upsertSkill(userId, task.skill_id, { evidence: Math.min(3, row.evidence + 0.5) });
    }
  }

  // Milestones follow their phase's tasks.
  const phaseId = (await one<{ phase_id: string }>("SELECT phase_id FROM tasks WHERE id = ?", [taskId]))?.phase_id;
  if (phaseId) {
    const remaining = await one<{ n: number }>(
      "SELECT COUNT(*) AS n FROM tasks WHERE phase_id = ? AND status != 'done'",
      [phaseId],
    );
    await run("UPDATE milestones SET achieved_at = ? WHERE phase_id = ? AND (? = 0) AND achieved_at IS NULL", [
      nowIso(),
      phaseId,
      remaining?.n ?? 1,
    ]);
  }

  return { status: next };
}

export async function progressStats(userId: string) {
  const roadmap = await getRoadmap(userId);
  const events = await all<{ type: string; label: string; created_at: string }>(
    "SELECT type, label, created_at FROM progress_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 12",
    [userId],
  );
  const assessments = await one<{ n: number }>("SELECT COUNT(*) AS n FROM attempts WHERE user_id = ?", [userId]);
  const skills = await getSkillRows(userId);
  const profile = await getProfile(userId);
  const roleId = profile?.target_role_id ?? null;
  const readiness = roleId ? (await readinessFor(userId, roleId)).readiness : 0;
  const milestones = roadmap
    ? await all<{ title: string; achieved_at: string | null }>("SELECT title, achieved_at FROM milestones WHERE roadmap_id = ?", [
        roadmap.id,
      ])
    : [];

  return {
    roadmap,
    events,
    assessments: assessments?.n ?? 0,
    skills,
    readiness,
    milestones,
    milestonesDone: milestones.filter((m) => m.achieved_at).length,
    milestonesTotal: milestones.length,
    completion: roadmap && roadmap.totals.tasks > 0 ? Math.round((roadmap.totals.done / roadmap.totals.tasks) * 100) : 0,
  };
}

/* ------------------------------------------------------------- assessment */

export async function assessmentSkills(userId: string, roleId: string, limit = 6) {
  const gap = await buildGap(userId, roleId);
  const levels = await getSkillLevels(userId);
  const candidates = [...gap.gaps, ...gap.existing]
    .sort((a, b) => b.priority - a.priority || b.importance - a.importance)
    .slice(0, limit)
    .map((item) => item.skill_id);

  const unique = [...new Set(candidates)];
  return (await Promise.all(unique
    .map(async (skillId) => {
      const items = await all<{ id: string; prompt: string; options: string; answer_index: number; explanation: string; difficulty: number }>(
        "SELECT id, prompt, options, answer_index, explanation, difficulty FROM assessment_items WHERE skill_id = ? ORDER BY difficulty",
        [skillId],
      );
      const row = levels.get(skillId);
      return {
        skill_id: skillId,
        name: await nameOfSkill(skillId),
        current: row?.effective_level ?? 0,
        self_rating: row?.self_rating ?? 0,
        items: items.map((item) => ({ ...item, options: parseJson<string[]>(item.options, []) })),
      };
    })))
    .filter((entry) => entry.items.length > 0);
}

export async function recordAttempt(
  userId: string,
  results: Array<{ skill_id: string; correct: number; total: number }>,
): Promise<Array<{ skill_id: string; name: string; level: number; previous: number }>> {
  const output: Array<{ skill_id: string; name: string; level: number; previous: number }> = [];
  for (const result of results) {
    if (result.total === 0) continue;
    const ratio = result.correct / result.total;
    const level = Math.round(Math.min(5, ratio * 5) * 100) / 100;
    const existing = await one<{ effective_level: number; self_rating: number }>(
      "SELECT effective_level, self_rating FROM profile_skills WHERE user_id = ? AND skill_id = ?",
      [userId, result.skill_id],
    );
    await run("INSERT INTO attempts (id, user_id, skill_id, correct, total, level_estimate, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      uid("at"),
      userId,
      result.skill_id,
      result.correct,
      result.total,
      level,
      nowIso(),
    ]);
    await upsertSkill(userId, result.skill_id, { assessed_level: level });
    await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      uid("ev"),
      userId,
      "assessment",
      result.skill_id,
      `Assessed ${await nameOfSkill(result.skill_id)}: ${levelWord(level)}`,
      JSON.stringify({ correct: result.correct, total: result.total }),
      nowIso(),
    ]);
    output.push({
      skill_id: result.skill_id,
      name: await nameOfSkill(result.skill_id),
      level,
      previous: existing?.effective_level ?? 0,
    });
  }
  return output;
}

/* -------------------------------------------------------------- interview */

export async function interviewQuestions(userId: string, roleId: string, limit = 6) {
  const gap = await buildGap(userId, roleId);
  const gapIds = gap.gaps.map((g) => g.skill_id);
  const rows = await all<{ id: string; prompt: string; type: string; rubric: string; level: number; skill_id: string }>(
    "SELECT id, prompt, type, rubric, level, skill_id FROM interview_questions WHERE role_id = ?",
    [roleId],
  );
  return (await Promise.all(rows
    .map(async (row) => ({ ...row, skill: await nameOfSkill(row.skill_id), targets_gap: gapIds.includes(row.skill_id) }))))
    .sort((a, b) => Number(b.targets_gap) - Number(a.targets_gap) || a.level - b.level)
    .slice(0, limit);
}

export async function publicPassport(slug: string) {
  const profile = await one<Profile & { user_id: string }>("SELECT * FROM profiles WHERE public_slug = ? AND passport_public = 1", [slug]);
  if (!profile) return undefined;
  const userId = profile.user_id;
  const role = profile.target_role_id
    ? await one<RoleRow>("SELECT * FROM career_roles WHERE id = ?", [profile.target_role_id])
    : undefined;
  const levels = (await getSkillRows(userId)).filter((row) => row.effective_level >= 2);
  const readiness = profile.target_role_id ? (await readinessFor(userId, profile.target_role_id)).readiness : 0;
  const roadmap = await getRoadmap(userId);
  const projects = await all<{ project_id: string; status: string }>("SELECT project_id, status FROM project_recs WHERE user_id = ?", [
    userId,
  ]);
  return {
    profile,
    role,
    readiness,
    skills: levels,
    roadmap: roadmap ? { totals: roadmap.totals, role: roadmap.role } : undefined,
    projects: (await Promise.all(projects.map(async (p) => ({
      title: (await one<{ title: string }>("SELECT title FROM projects WHERE id = ?", [p.project_id]))?.title ?? p.project_id,
      status: p.status,
    })))),
  };
}
