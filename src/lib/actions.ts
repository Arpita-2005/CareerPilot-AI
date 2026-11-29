"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { all, nowIso, one, run, uid } from "./db";
import { createSession, createUser, destroySession, findUserByEmail, verifyPassword } from "./auth";
import { requireUser } from "./session";
import { answerQuiz, openQuiz } from "./quiz";
import { DEMO_EMAIL, DEMO_PASSWORD, ensureSeeded } from "./seed";
import { ensureDemoJourney } from "./demo";
import {
  buildGap,
  getProfile,
  latestGap,
  rankRoles,
  matchProjects,
  planRoadmap,
  saveGap,
  saveProjectRecommendations,
  saveRevision,
  saveRoadmap,
  toggleTask,
  diffRoadmaps,
  getRoadmap,
  upsertSkill,
  recordAttempt,
  interviewQuestions,
} from "./engine";
import { coachAnswer, explainGap, explainMatches, explainRoadmap, saveNotes, scoreInterviewAnswer } from "./ai";

function text(formData: FormData, key: string, fallback = ""): string {
  const value = formData.get(key);
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function int(formData: FormData, key: string, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(text(formData, key), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.max(min, Math.min(max, parsed));
}

/**
 * Evidence links are proof of work, so they must be a real public URL.
 * Accepts http(s) URLs on any host (GitHub, a live demo, a notebook) and
 * rejects anything that is not a well-formed link.
 */
function isEvidenceUrl(raw: string): boolean {
  if (raw.length < 12 || raw.length > 400) return false;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    if (!url.hostname.includes(".")) return false;
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------- auth */

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function signupAction(formData: FormData): Promise<void> {
  await ensureSeeded();
  const email = text(formData, "email").toLowerCase();
  const name = text(formData, "name");
  const password = String(formData.get("password") ?? "");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect("/login?mode=signup&error=email");
  if (password.length < 8) redirect("/login?mode=signup&error=password");
  if (await findUserByEmail(email)) redirect("/login?mode=signup&error=exists");

  const userId = await createUser(email, password, name);
  await createSession(userId);
  redirect("/onboarding");
}

export async function loginAction(formData: FormData): Promise<void> {
  await ensureSeeded();
  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) redirect("/login?error=missing");

  const user = await findUserByEmail(email);
  if (!user || !verifyPassword(password, user.password_hash)) redirect("/login?error=credentials");

  await createSession(user.id);
  if (email === DEMO_EMAIL) await ensureDemoJourney(user.id);
  const profile = await getProfile(user.id);
  redirect(profile?.onboarded ? "/dashboard" : "/onboarding");
}

export async function demoAction(): Promise<void> {
  await ensureSeeded();
  const user = await findUserByEmail(DEMO_EMAIL);
  if (!user) redirect("/login?error=credentials");
  await createSession(user.id);
  await ensureDemoJourney(user.id);
  redirect("/dashboard");
}

/* ------------------------------------------------------------- onboarding */

export async function saveProfileAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const interests = formData.getAll("interests").filter((value): value is string => typeof value === "string");
  const knownSkills = formData.getAll("known_skills").filter((value): value is string => typeof value === "string");

  await run(
    `UPDATE profiles SET
        full_name = ?, education_level = ?, degree = ?, field_of_study = ?, year_of_study = ?,
        weekly_hours = ?, timeline_weeks = ?, goal_status = ?, onboarded = 1, updated_at = ?
      WHERE user_id = ?`,
    [
      text(formData, "full_name", user.name),
      text(formData, "education_level", "B.Tech"),
      text(formData, "degree"),
      text(formData, "field_of_study"),
      int(formData, "year_of_study", 2, 1, 6),
      int(formData, "weekly_hours", 10, 2, 40),
      int(formData, "timeline_weeks", 12, 4, 40),
      text(formData, "goal_status", "unsure"),
      nowIso(),
      user.id,
    ],
  );

  await run("DELETE FROM profile_interests WHERE user_id = ?", [user.id]);
  for (const interest of interests) {
    await run("INSERT INTO profile_interests (user_id, interest, weight) VALUES (?, ?, 1) ON CONFLICT (user_id, interest) DO UPDATE SET weight = excluded.weight", [user.id, interest]);
  }

  // Self-ratings are the honest starting point before any assessment exists.
  for (const skillId of knownSkills) {
    await upsertSkill(user.id, skillId, { self_rating: 3 });
  }

  await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    uid("ev"),
    user.id,
    "profile_completed",
    user.id,
    "Completed your career profile",
    JSON.stringify({ interests: interests.length }),
    nowIso(),
  ]);

  revalidatePath("/explore");
  redirect("/explore");
}

export async function selectRoleAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const roleId = text(formData, "roleId");
  if (!roleId) redirect("/explore");

  await run("UPDATE profiles SET target_role_id = ?, updated_at = ? WHERE user_id = ?", [roleId, nowIso(), user.id]);
  await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    uid("ev"),
    user.id,
    "role_selected",
    roleId,
    `Set target role: ${(await one<{ title: string }>("SELECT title FROM career_roles WHERE id = ?", [roleId]))?.title ?? roleId}`,
    "{}",
    nowIso(),
  ]);

  revalidatePath("/gap");
  redirect("/assessment");
}

/* ------------------------------------------------------------------- gap */

export async function analyzeGapAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = text(formData, "roleId") || profile?.target_role_id || "";
  if (!roleId) redirect("/explore");

  if (roleId !== profile?.target_role_id) {
    await run("UPDATE profiles SET target_role_id = ?, updated_at = ? WHERE user_id = ?", [roleId, nowIso(), user.id]);
  }

  const gap = await buildGap(user.id, roleId);
  const narrative = await explainGap(user.id, gap);
  const gapId = await saveGap(user.id, {
    ...gap,
    narrative: narrative.narrative,
    identified_gap: narrative.identified_gap,
    next_step: narrative.next_step,
    generated_by: narrative.generated_by,
    model: narrative.model,
  });

  await saveProjectRecommendations(user.id, await matchProjects(user.id, roleId, 4));

  revalidatePath("/gap");
  revalidatePath("/projects");
  redirect(`/gap?analysis=${gapId}`);
}

/* ------------------------------------------------------------- assessment */

export async function submitAssessmentAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const items = await all<{ id: string; skill_id: string; answer_index: number }>(
    "SELECT id, skill_id, answer_index FROM assessment_items",
  );

  const aggregate = new Map<string, { correct: number; total: number }>();
  for (const item of items) {
    const raw = formData.get(`item:${item.id}`);
    if (raw === null) continue;
    const entry = aggregate.get(item.skill_id) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (Number(raw) === item.answer_index) entry.correct += 1;
    aggregate.set(item.skill_id, entry);
  }

  const results = [...aggregate.entries()].map(([skill_id, value]) => ({ skill_id, ...value }));
  if (results.length > 0) await recordAttempt(user.id, results);

  const profile = await getProfile(user.id);
  if (profile?.target_role_id) {
    const gap = await buildGap(user.id, profile.target_role_id);
    await saveGap(user.id, gap);
    await saveProjectRecommendations(user.id, await matchProjects(user.id, profile.target_role_id, 4));
  }

  revalidatePath("/gap");
  revalidatePath("/dashboard");
  redirect("/gap?assessed=1");
}

/* ------------------------------------------------------------- quiz flow */

export async function startAssessmentAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const skillId = text(formData, "skillId");
  const mode = text(formData, "mode", "assess") === "verify" ? "verify" : "assess";
  if (!skillId) redirect("/assessment");

  await openQuiz(user.id, skillId, mode);
  revalidatePath("/assessment");
  redirect(`/assessment/${skillId}?mode=${mode}`);
}

export async function answerAssessmentAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const skillId = text(formData, "skillId");
  const mode = text(formData, "mode", "assess") === "verify" ? "verify" : "assess";
  const itemId = text(formData, "itemId");
  const choice = Number(text(formData, "choice", "-1"));
  if (!skillId || !itemId || !Number.isFinite(choice) || choice < 0) redirect("/assessment");

  await answerQuiz(user.id, skillId, mode, itemId, choice);

  revalidatePath("/assessment");
  revalidatePath("/gap");
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  redirect(`/assessment/${skillId}?mode=${mode}`);
}

/* ---------------------------------------------------------------- roadmap */

async function buildAndSaveRoadmap(userId: string, roleId: string, weeklyHours: number, timelineWeeks: number) {
  const gap = await buildGap(userId, roleId);
  const phases = await planRoadmap(gap, weeklyHours, timelineWeeks);
  const rationale = await explainRoadmap(
    userId,
    gap.role.title,
    phases.map((phase) => ({
      title: phase.title,
      week_start: phase.week_start,
      week_end: phase.week_end,
      focus: phase.focus,
      tasks: phase.tasks.map((task) => ({ title: task.title, est_hours: task.est_hours })),
    })),
    weeklyHours,
    timelineWeeks,
  );
  const roadmapId = await saveRoadmap(userId, roleId, (await latestGap(userId))?.id ?? null, weeklyHours, timelineWeeks, phases, {
    generated_by: rationale.generated_by,
    model: rationale.model,
    rationale: rationale.rationale,
  });
  return roadmapId;
}

export async function generateRoadmapAction(): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;
  if (!roleId) redirect("/explore");

  await buildAndSaveRoadmap(user.id, roleId, profile.weekly_hours, profile.timeline_weeks);

  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  redirect("/roadmap?generated=1");
}

export async function replanAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;
  if (!roleId) redirect("/explore");

  const weeklyHours = int(formData, "weekly_hours", profile.weekly_hours, 2, 40);
  const timelineWeeks = int(formData, "timeline_weeks", profile.timeline_weeks, 4, 40);
  const reason = text(formData, "reason", "Availability changed");

  const before = await getRoadmap(user.id);
  await run("UPDATE profiles SET weekly_hours = ?, timeline_weeks = ?, updated_at = ? WHERE user_id = ?", [
    weeklyHours,
    timelineWeeks,
    nowIso(),
    user.id,
  ]);

  const roadmapId = await buildAndSaveRoadmap(user.id, roleId, weeklyHours, timelineWeeks);
  const after = await getRoadmap(user.id, roadmapId);
  if (before && after) {
    await saveRevision(roadmapId, diffRoadmaps(before, after, reason));
  }

  revalidatePath("/roadmap");
  redirect("/roadmap?replanned=1");
}

export async function toggleTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const taskId = text(formData, "taskId");
  if (taskId) await toggleTask(user.id, taskId);
  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
}

/* --------------------------------------------------------------- projects */

export async function setProjectStatusAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const projectId = text(formData, "projectId");
  const status = text(formData, "status", "suggested");
  if (!projectId) redirect("/projects");

  const project = await one<{ title: string; skills: string }>("SELECT title, skills FROM projects WHERE id = ?", [projectId]);
  let projectSkills: string[] = [];
  try {
    projectSkills = JSON.parse(project?.skills ?? "[]") as string[];
  } catch {
    projectSkills = [];
  }

  // A brief can be opened before it has a recommendation row: a role catalog
  // that grew after the recs were saved, a re-plan, or a brief the student
  // found themselves. Without this row the status update below would match
  // zero rows and the click would silently do nothing.
  const existingRec = await one<{ id: string }>("SELECT id FROM project_recs WHERE user_id = ? AND project_id = ?", [
    user.id,
    projectId,
  ]);
  if (!existingRec) {
    await run(
      "INSERT INTO project_recs (id, user_id, project_id, rationale, gap_skills, rank, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [uid("pr"), user.id, projectId, "", JSON.stringify(projectSkills), 99, "suggested", nowIso()],
    );
  }

  if (status === "built") {
    // "Shipped" is evidence, not a button: it needs a public link and a reflection.
    const evidenceUrl = text(formData, "evidenceUrl").trim().slice(0, 400);
    const reflection = text(formData, "reflection").trim().slice(0, 300);
    if (!isEvidenceUrl(evidenceUrl) || reflection.length < 10) {
      redirect("/projects?error=evidence");
    }

    await run(
      "UPDATE project_recs SET status = ?, evidence_url = ?, reflection = ?, shipped_at = ? WHERE user_id = ? AND project_id = ?",
      [status, evidenceUrl, reflection, nowIso(), user.id, projectId],
    );

    await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      uid("ev"),
      user.id,
      "project_built",
      projectId,
      `Shipped project: ${project?.title ?? projectId}`,
      JSON.stringify({ evidence_url: evidenceUrl }),
      nowIso(),
    ]);

    if (project) {
      for (const skillId of projectSkills) {
        const row = await one<{ evidence: number }>("SELECT evidence FROM profile_skills WHERE user_id = ? AND skill_id = ?", [
          user.id,
          skillId,
        ]);
        if (row) await upsertSkill(user.id, skillId, { evidence: Math.min(3, row.evidence + 1) });
      }
    }
  } else {
    await run("UPDATE project_recs SET status = ? WHERE user_id = ? AND project_id = ?", [status, user.id, projectId]);
  }

  revalidatePath("/projects");
  revalidatePath("/dashboard");
  revalidatePath("/passport");
}

/* ------------------------------------------------------------------ coach */

export async function askCoachAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const question = text(formData, "question");
  if (!question) redirect("/coach");

  await run("INSERT INTO coach_messages (id, user_id, role, content, citations, generated_by, created_at) VALUES (?, ?, 'user', ?, '[]', 'user', ?)", [
    uid("msg"),
    user.id,
    question.slice(0, 600),
    nowIso(),
  ]);

  const reply = await coachAnswer(user.id, question.slice(0, 600));

  await run("INSERT INTO coach_messages (id, user_id, role, content, citations, generated_by, created_at) VALUES (?, ?, 'assistant', ?, ?, ?, ?)", [
    uid("msg"),
    user.id,
    reply.answer,
    JSON.stringify(reply.citations),
    reply.generated_by,
    nowIso(),
  ]);

  revalidatePath("/coach");
}

/* -------------------------------------------------------------- interview */

export async function practiceAnswerAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const questionId = text(formData, "questionId");
  const answer = text(formData, "answer");
  if (!questionId || answer.length < 10) redirect("/interview?error=short");

  const question = await one<{ id: string; prompt: string; rubric: string; skill_id: string }>(
    "SELECT id, prompt, rubric, skill_id FROM interview_questions WHERE id = ?",
    [questionId],
  );
  if (!question) redirect("/interview");

  const feedback = await scoreInterviewAnswer(user.id, question.prompt, question.rubric, answer);

  await run("INSERT INTO interview_practice (id, user_id, question_id, answer, feedback, score, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    uid("iv"),
    user.id,
    questionId,
    answer,
    JSON.stringify({
      strengths: feedback.strengths,
      improvements: feedback.improvements,
      outline: feedback.model_answer_outline,
      generated_by: feedback.generated_by,
      model: feedback.model,
    }),
    feedback.score,
    nowIso(),
  ]);

  await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    uid("ev"),
    user.id,
    "interview_practice",
    questionId,
    `Practised interview answer (${feedback.score}/5)`,
    "{}",
    nowIso(),
  ]);

  revalidatePath("/interview");
}

export async function suggestQuestionsAction(): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (!profile?.target_role_id) redirect("/explore");
  await interviewQuestions(user.id, profile.target_role_id, 6);
  revalidatePath("/interview");
}

/* --------------------------------------------------------------- passport */

export async function togglePassportAction(): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const slug = profile?.public_slug || `student-${user.id.slice(-6)}`;
  await run("UPDATE profiles SET public_slug = ?, passport_public = ?, updated_at = ? WHERE user_id = ?", [
    slug,
    profile?.passport_public ? 0 : 1,
    nowIso(),
    user.id,
  ]);
  revalidatePath("/dashboard");
  revalidatePath(`/passport/${slug}`);
}



/* ------------------------------------------- AI explanations for matches */

/**
 * Explains the careers, projects or roadmap activities the engine already chose.
 * Ranking and scoring never move here — only the narrative does.
 */
export async function explainMatchesAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const raw = text(formData, "kind");
  const kind: "role" | "project" | "task" = raw === "project" ? "project" : raw === "task" ? "task" : "role";
  const profile = await getProfile(user.id);
  const roleId = text(formData, "roleId") || profile?.target_role_id || "";

  let items: Array<{ id: string; title: string; detail: string }> = [];
  let back = "/explore";

  if (kind === "role") {
    items = (await rankRoles(user.id))
      .slice(0, 4)
      .map((role) => ({
        id: role.id,
        title: role.title,
        detail: `readiness ${role.readiness}/100, coverage ${role.coverage}%, ${role.skillsHave}/${role.skillsTotal} required skills met, interest matches ${role.matchedInterests.join(", ") || "none"}, blocking gaps ${role.coreGaps.slice(0, 3).join(", ") || "none"}`,
      }));
    back = "/explore";
  } else if (kind === "project") {
    if (!roleId) redirect("/explore");
    items = (await matchProjects(user.id, roleId, 3)).map((project) => ({
      id: project.id,
      title: project.title,
      detail: `closes ${project.closes.join(", ") || "no tracked gap"}, level ${project.level}/3, ${project.est_hours} hours, brief: ${project.brief}`,
    }));
    back = "/projects";
  } else {
    const roadmap = await getRoadmap(user.id);
    if (!roadmap) redirect("/roadmap");
    items = roadmap.phases
      .flatMap((phase) => phase.tasks)
      .filter((task) => task.status !== "done")
      .slice(0, 6)
      .map((task) => ({
        id: task.id,
        title: task.title,
        detail: `${task.description} (${task.est_hours}h, resource: ${task.resource_title})`,
      }));
    back = "/roadmap";
  }

  const result = await explainMatches(user.id, kind, items);
  await saveNotes(user.id, kind, result);
  revalidatePath(back);
  redirect(back);
}
