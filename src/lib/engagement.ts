import { all, one } from "./db";
import type { RoadmapView } from "./engine";

/**
 * Engagement helpers: today's plan, streak, pace and interview readiness.
 *
 * Everything here is derived from stored facts (roadmap tasks, progress_events,
 * interview_practice). Nothing in this module raises the readiness score — task
 * clicks stay momentum-only, as the readiness model requires.
 */

export type TodayTask = {
  id: string;
  title: string;
  description: string;
  phase: string;
  est_hours: number;
  resource_title: string;
  resource_url: string;
};

export type TodayPlan = {
  tasks: TodayTask[];
  minutes: number;
  remaining: number;
};

const TODAY_MINUTES_BUDGET = 60;
const TODAY_MAX_TASKS = 3;

/**
 * The next 1-3 unfinished tasks in roadmap order, capped near an hour of work.
 * A first task is always included even when it is longer than the budget, so the
 * card never renders empty while work remains.
 */
export function todayPlan(roadmap: RoadmapView | undefined | null): TodayPlan {
  if (!roadmap) return { tasks: [], minutes: 0, remaining: 0 };

  const pending = [...roadmap.phases]
    .sort((a, b) => a.idx - b.idx)
    .flatMap((phase) =>
      phase.tasks
        .filter((task) => task.status !== "done")
        .map((task) => ({
          id: task.id,
          title: task.title,
          description: task.description,
          phase: `Phase ${phase.idx}`,
          est_hours: task.est_hours,
          resource_title: task.resource_title,
          resource_url: task.resource_url,
        })),
    );

  const picked: TodayTask[] = [];
  let hours = 0;
  for (const task of pending) {
    if (picked.length >= TODAY_MAX_TASKS) break;
    const wouldBe = hours + task.est_hours;
    if (picked.length > 0 && wouldBe * 60 > TODAY_MINUTES_BUDGET) continue;
    picked.push(task);
    hours = wouldBe;
    if (hours * 60 >= TODAY_MINUTES_BUDGET) break;
  }

  return { tasks: picked, minutes: Math.round(hours * 60), remaining: pending.length };
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Consecutive active days, counting back from today (or yesterday, so a student
 * who has not opened the app yet today keeps their streak).
 */
export async function activityStreak(userId: string): Promise<{ days: number; lastActive: string | null }> {
  const rows = await all<{ created_at: string }>(
    "SELECT created_at FROM progress_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 400",
    [userId],
  );
  const days = new Set(rows.map((row) => dayKey(row.created_at)));
  if (days.size === 0) return { days: 0, lastActive: null };

  const sorted = [...days].sort();
  const lastActive = sorted[sorted.length - 1] ?? null;

  const now = new Date();
  let cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (!days.has(cursor.toISOString().slice(0, 10))) {
    cursor = new Date(cursor.getTime() - 86_400_000);
    if (!days.has(cursor.toISOString().slice(0, 10))) return { days: 0, lastActive };
  }

  let count = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) {
    count += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }
  return { days: count, lastActive };
}

export type PaceStatus = {
  behind: boolean;
  weeksElapsed: number;
  expectedHours: number;
  doneHours: number;
  shortfallHours: number;
  weeksNeeded: number;
};

/**
 * "Behind schedule" compares finished hours against the weekly commitment since
 * the roadmap was created. It is a pace signal only: it never changes readiness.
 */
export function paceStatus(roadmap: RoadmapView | undefined | null): PaceStatus {
  if (!roadmap) {
    return { behind: false, weeksElapsed: 0, expectedHours: 0, doneHours: 0, shortfallHours: 0, weeksNeeded: 0 };
  }
  const started = new Date(roadmap.created_at).getTime();
  const weeksElapsed = Number.isNaN(started) ? 0 : Math.max(0, Math.floor((Date.now() - started) / (7 * 86_400_000)));
  const expectedHours = Math.min(roadmap.totals.hours, roadmap.weekly_hours * weeksElapsed);
  const doneHours = roadmap.totals.hoursDone;
  const shortfallHours = Math.max(0, Math.round(expectedHours - doneHours));
  const remainingHours = Math.max(0, roadmap.totals.hours - doneHours);
  const weeksNeeded = roadmap.weekly_hours > 0 ? Math.ceil(remainingHours / roadmap.weekly_hours) : 0;
  return {
    behind: weeksElapsed >= 1 && shortfallHours >= 2,
    weeksElapsed,
    expectedHours: Math.round(expectedHours),
    doneHours: Math.round(doneHours),
    shortfallHours,
    weeksNeeded,
  };
}

export async function interviewReadiness(
  userId: string,
): Promise<{ percent: number; attempts: number; best: number; average: number }> {
  const row = await one<{ attempts: number | string; avg: number | string | null; best: number | string | null }>(
    "SELECT COUNT(*) AS attempts, AVG(score) AS avg, MAX(score) AS best FROM interview_practice WHERE user_id = ?",
    [userId],
  );
  const attempts = Number(row?.attempts ?? 0);
  const average = Number(row?.avg ?? 0);
  const best = Number(row?.best ?? 0);
  return {
    percent: attempts > 0 ? Math.round((average / 5) * 100) : 0,
    attempts,
    best: Math.round(best * 10) / 10,
    average: Math.round(average * 10) / 10,
  };
}

export type Checkin = {
  id: string;
  user_id: string;
  week_of: string;
  finished: string;
  blocked: string;
  hours_next: number;
  summary: string;
  generated_by: string;
  created_at: string;
};

export async function latestCheckin(userId: string): Promise<Checkin | undefined> {
  return one<Checkin>("SELECT * FROM checkins WHERE user_id = ? ORDER BY created_at DESC LIMIT 1", [userId]);
}
