"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { nowIso, one, run, uid } from "./db";
import { requireUser } from "./session";
import { getProfile, getRoadmap, latestGap } from "./engine";
import { explainCheckin } from "./ai";
import { replanAction, saveProfileAction } from "./actions";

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
 * The 2-minute weekly check-in.
 *
 * Order matters: the check-in row and its explanation are written first, then the
 * proven re-plan path runs (which redirects). Completed tasks are never touched by
 * a re-plan, so finished work survives even when hours drop.
 */
export async function weeklyCheckinAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id ?? null;
  if (!roleId) redirect("/explore");

  const finished = text(formData, "finished").slice(0, 500);
  const blocked = text(formData, "blocked").slice(0, 500);
  const hoursNext = int(formData, "hours_next", profile?.weekly_hours ?? 10, 2, 40);
  const weeks = int(formData, "timeline_weeks", profile?.timeline_weeks ?? 12, 4, 40);

  const before = await getRoadmap(user.id);
  const gap = await latestGap(user.id);
  const remainingTasks = before ? Math.max(0, before.totals.tasks - before.totals.done) : 0;

  const ctx = {
    roleTitle: gap?.role.title ?? before?.role.title ?? "your target role",
    readiness: gap?.readiness ?? 0,
    hoursBefore: before?.weekly_hours ?? hoursNext,
    hoursAfter: hoursNext,
    weeksBefore: before?.timeline_weeks ?? weeks,
    weeksAfter: weeks,
    finished,
    blocked,
    changed: before
      ? [`${remainingTasks} unfinished tasks re-sequenced around ${hoursNext} hours a week`]
      : [],
  };

  // Write the check-in straight away with a deterministic summary so the student
  // never waits on the model; the AI wording is upgraded after the response.
  const checkinId = uid("ck");
  const hoursMoved = ctx.hoursAfter - ctx.hoursBefore;
  const rulesSummary = [
    hoursMoved === 0
      ? `Your plan keeps ${hoursNext} hours a week, and the ${remainingTasks} unfinished tasks were re-sequenced around that.`
      : hoursMoved < 0
        ? `Your plan now runs on ${hoursNext} hours a week instead of ${ctx.hoursBefore}, so the ${remainingTasks} unfinished tasks are spread over more weeks.`
        : `Your plan now runs on ${hoursNext} hours a week instead of ${ctx.hoursBefore}, so the ${remainingTasks} unfinished tasks move earlier and finish sooner.`,
    blocked ? `You flagged \u201c${blocked.slice(0, 120)}\u201d as a blocker, so the next phase starts lighter.` : "",
    "Nothing you already finished was removed.",
  ]
    .filter(Boolean)
    .join(" ");

  await run(
    "INSERT INTO checkins (id, user_id, week_of, finished, blocked, hours_next, summary, generated_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      checkinId,
      user.id,
      new Date().toISOString().slice(0, 10),
      finished,
      blocked,
      hoursNext,
      rulesSummary,
      "rules",
      nowIso(),
    ],
  );

  after(async () => {
    try {
      const narrative = await explainCheckin(user.id, ctx);
      if (narrative.generated_by === "ai" && narrative.summary) {
        await run("UPDATE checkins SET summary = ?, generated_by = ? WHERE id = ?", [
          narrative.summary,
          narrative.generated_by,
          checkinId,
        ]);
      }
    } catch {
      // The deterministic summary above is already stored.
    }
  });

  await run("INSERT INTO progress_events (id, user_id, type, entity_id, label, payload, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    uid("ev"),
    user.id,
    "checkin",
    user.id,
    `Weekly check-in · ${hoursNext}h next week`,
    JSON.stringify({ finished: finished.length, blocked: blocked.length }),
    nowIso(),
  ]);

  revalidatePath("/dashboard");
  revalidatePath("/roadmap");

  // Hand the actual re-plan to the existing, already-verified replan path.
  const delegated = new FormData();
  delegated.set("weekly_hours", String(hoursNext));
  delegated.set("timeline_weeks", String(weeks));
  delegated.set(
    "reason",
    `Weekly check-in: ${finished ? finished.slice(0, 120) : "no tasks reported"}${
      blocked ? ` · blocked by ${blocked.slice(0, 120)}` : ""
    }`,
  );
  await replanAction(delegated);
}

/**
 * Turns a coach suggestion into a real roadmap task, so advice becomes action.
 * It is appended to the current phase and carries a free resource when one exists.
 */
export async function addCoachTaskAction(formData: FormData): Promise<void> {
  const user = await requireUser();
  const title = text(formData, "title").slice(0, 160);
  const skillId = text(formData, "skillId") || null;
  const hours = int(formData, "est_hours", 2, 1, 12);
  if (!title) redirect("/coach");

  const roadmap = await getRoadmap(user.id);
  if (!roadmap || roadmap.phases.length === 0) redirect("/roadmap");

  const target =
    roadmap.phases.find((phase) => phase.tasks.some((task) => task.status !== "done")) ??
    roadmap.phases[roadmap.phases.length - 1];

  const resource = skillId
    ? await one<{ title: string; url: string }>("SELECT title, url FROM resources WHERE skill_id = ? ORDER BY level LIMIT 1", [skillId])
    : undefined;

  await run(
    `INSERT INTO tasks (id, roadmap_id, phase_id, idx, title, description, skill_id, est_hours, resource_title, resource_url, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'todo')`,
    [
      uid("tk"),
      roadmap.id,
      target.id,
      target.tasks.length,
      title,
      "Added from the career coach so the advice turns into a tracked task.",
      skillId,
      hours,
      resource?.title ?? "",
      resource?.url ?? "",
    ],
  );

  revalidatePath("/roadmap");
  revalidatePath("/dashboard");
  redirect("/roadmap?added=1");
}

/**
 * Fills onboarding with a believable sample student (a real name, IT interests and
 * 8 hours a week) so a judge or a student unsure about their goal can reach a
 * complete roadmap in under two minutes. Nothing is hidden: the profile form shows
 * every value and the student can edit it before continuing.
 */
export async function demoPrefillAction(): Promise<void> {
  const user = await requireUser();
  const form = new FormData();
  form.set("full_name", user.name?.trim() || "Ananya Verma");
  form.set("education_level", "B.Tech");
  form.set("degree", "B.Tech Information Technology");
  form.set("field_of_study", "Information Technology");
  form.set("year_of_study", "3");
  form.set("goal_status", "decided");
  form.set("weekly_hours", "8");
  form.set("timeline_weeks", "14");
  for (const interest of ["ai", "data", "web"]) form.append("interests", interest);
  await saveProfileAction(form);
}
