import { all, one, run, uid } from "./db";
import { buildGap, getProfile, getSkillLevels, recordAttempt, saveGap, upsertSkill } from "./engine";

/**
 * Adaptive skill quiz.
 *
 * Rules decide the level; the model never does. Each answer moves the next
 * question's difficulty up or down, the level is capped so a couple of easy
 * questions can never produce "expert", and every session is persisted so a
 * student can quit midway and resume where they stopped.
 */

export type QuizMode = "assess" | "verify";

export type QuizAnswer = { item_id: string; difficulty: number; choice: number; correct: boolean };

export type QuizItem = {
  id: string;
  prompt: string;
  options: string[];
  answer_index: number;
  explanation: string;
  difficulty: number;
};

export type QuizConfidence = "low" | "medium" | "high";

export type QuizResult = {
  level: number;
  confidence: QuizConfidence;
  correct: number;
  total: number;
  before: number;
  after: number;
  passed: boolean;
};

export type QuizState = {
  id: string;
  skill_id: string;
  mode: QuizMode;
  asked: string;
  answers: string;
  cursor: number;
  baseline_readiness: number;
  result: string;
};

export const TARGET_ANSWERS: Record<QuizMode, number> = { assess: 6, verify: 3 };

function nowIso(): string {
  return new Date().toISOString();
}

function parse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function levelFromAnswers(answers: QuizAnswer[]): { level: number; confidence: QuizConfidence; cap: number } {
  const total = answers.length;
  if (total === 0) return { level: 0, confidence: "low", cap: 0 };

  const weight = answers.reduce((sum, answer) => sum + Math.max(1, answer.difficulty), 0);
  const earned = answers.reduce((sum, answer) => sum + (answer.correct ? Math.max(1, answer.difficulty) : 0), 0);
  const raw = weight === 0 ? 0 : (earned / weight) * 5;

  const hardCorrect = answers.filter((answer) => answer.correct && answer.difficulty >= 4).length;

  // A short quiz or one with no hard question correct can never prove expertise.
  let cap = 5;
  if (total < 3) cap = 2;
  else if (hardCorrect === 0) cap = 3; // "working" is the ceiling without a difficulty 4+ win

  const level = Math.max(0, Math.min(cap, Math.round(raw)));
  const confidence: QuizConfidence =
    total >= 5 && answers.some((answer) => answer.difficulty >= 3) ? "high" : total >= 3 ? "medium" : "low";

  return { level, confidence, cap };
}

export function confidenceLabel(value: QuizConfidence): string {
  return value === "high" ? "High confidence" : value === "medium" ? "Medium confidence" : "Low confidence";
}

export async function quizItems(skillId: string): Promise<QuizItem[]> {
  const rows = await all<{
    id: string;
    prompt: string;
    options: string;
    answer_index: number;
    explanation: string;
    difficulty: number;
  }>(
    "SELECT id, prompt, options, answer_index, explanation, difficulty FROM assessment_items WHERE skill_id = ? ORDER BY difficulty, id",
    [skillId],
  );
  return rows.map((row) => ({
    id: row.id,
    prompt: row.prompt,
    options: parse<string[]>(row.options, []),
    answer_index: row.answer_index,
    explanation: row.explanation,
    difficulty: row.difficulty,
  }));
}

export function pickNext(items: QuizItem[], asked: string[], cursor: number): QuizItem | undefined {
  const seen = new Set(asked);
  const remaining = items.filter((item) => !seen.has(item.id));
  if (remaining.length === 0) return undefined;
  return remaining.sort(
    (a, b) => Math.abs(a.difficulty - cursor) - Math.abs(b.difficulty - cursor) || a.difficulty - b.difficulty,
  )[0];
}

export async function getQuizState(userId: string, skillId: string, mode: QuizMode): Promise<QuizState | undefined> {
  return one<QuizState>(
    "SELECT id, skill_id, mode, asked, answers, cursor, baseline_readiness, result FROM assessment_state WHERE user_id = ? AND skill_id = ? AND mode = ?",
    [userId, skillId, mode],
  );
}

async function readinessFor(userId: string): Promise<number> {
  const profile = await getProfile(userId);
  if (!profile?.target_role_id) return 0;
  const gap = await buildGap(userId, profile.target_role_id);
  return Math.round(Number(gap.readiness) || 0);
}

/** Start a fresh session, or keep an unfinished one so progress is never lost. */
export async function openQuiz(userId: string, skillId: string, mode: QuizMode): Promise<QuizState> {
  const existing = await getQuizState(userId, skillId, mode);
  if (existing) {
    const answers = parse<QuizAnswer[]>(existing.answers, []);
    const finished = Object.keys(parse<Record<string, unknown>>(existing.result, {})).length > 0;
    if (!finished && answers.length < TARGET_ANSWERS[mode]) return existing;
    await run("DELETE FROM assessment_state WHERE id = ?", [existing.id]);
  }

  const baseline = await readinessFor(userId);
  const id = uid("qz");
  await run(
    "INSERT INTO assessment_state (id, user_id, skill_id, mode, asked, answers, cursor, baseline_readiness, result, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, userId, skillId, mode, "[]", "[]", 2, baseline, "{}", nowIso()],
  );

  return {
    id,
    skill_id: skillId,
    mode,
    asked: "[]",
    answers: "[]",
    cursor: 2,
    baseline_readiness: baseline,
    result: "{}",
  };
}

export async function quizProgress(userId: string, skillId: string, mode: QuizMode) {
  const state = await getQuizState(userId, skillId, mode);
  const answers = state ? parse<QuizAnswer[]>(state.answers, []) : [];
  const finished = state ? Object.keys(parse<Record<string, unknown>>(state.result, {})).length > 0 : false;
  return { state, answered: answers.length, target: TARGET_ANSWERS[mode], finished };
}

export type AnswerOutcome = {
  correct: boolean;
  explanation: string;
  difficulty: number;
  result?: QuizResult;
  finished: boolean;
};

export async function answerQuiz(
  userId: string,
  skillId: string,
  mode: QuizMode,
  itemId: string,
  choice: number,
): Promise<AnswerOutcome | null> {
  const state = await getQuizState(userId, skillId, mode);
  if (!state) return null;

  const items = await quizItems(skillId);
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return null;

  const asked = parse<string[]>(state.asked, []);
  if (asked.includes(item.id)) {
    // Already answered in this session — keep the flow idempotent.
    return null;
  }

  const answers = parse<QuizAnswer[]>(state.answers, []);
  const correct = choice === item.answer_index;
  answers.push({ item_id: item.id, difficulty: item.difficulty, choice, correct });
  asked.push(item.id);

  // Adaptive step: a correct answer raises the next question's difficulty.
  const cursor = correct ? Math.min(5, item.difficulty + 1) : Math.max(1, item.difficulty - 1);
  const next = pickNext(items, asked, cursor);
  const done = answers.length >= TARGET_ANSWERS[mode] || !next;

  let result: QuizResult | undefined;
  let nextCursor = cursor;

  if (done) {
    const graded = levelFromAnswers(answers);
    const correctCount = answers.filter((answer) => answer.correct).length;
    const levels = await getSkillLevels(userId);
    const current = levels.get(skillId)?.effective_level ?? 0;
    const passed = mode === "verify" ? correctCount >= 2 : graded.level >= 2;

    let level = graded.level;
    if (mode === "verify") {
      // A passed verification is proof of applied learning: one step up, capped at "strong".
      level = passed ? Math.max(graded.level, Math.min(4, Math.round(current) + 1)) : Math.round(current);
    }

    if (mode === "assess" || passed) {
      await recordAttempt(userId, [{ skill_id: skillId, correct: correctCount, total: answers.length }]);
      await upsertSkill(userId, skillId, { assessed_level: level });
    }

    const after = await readinessFor(userId);
    const profile = await getProfile(userId);
    if (profile?.target_role_id) {
      const gap = await buildGap(userId, profile.target_role_id);
      await saveGap(userId, gap);
    }

    result = {
      level,
      confidence: graded.confidence,
      correct: correctCount,
      total: answers.length,
      before: state.baseline_readiness,
      after,
      passed,
    };
    nextCursor = cursor;
  }

  await run("UPDATE assessment_state SET asked = ?, answers = ?, cursor = ?, result = ?, updated_at = ? WHERE id = ?", [
    JSON.stringify(asked),
    JSON.stringify(answers),
    nextCursor,
    JSON.stringify(result ?? {}),
    nowIso(),
    state.id,
  ]);

  return { correct, explanation: item.explanation, difficulty: item.difficulty, result, finished: done };
}

export async function attemptSummary(userId: string): Promise<Map<string, { total: number; correct: number }>> {
  const rows = await all<{ skill_id: string; total: string; correct: string }>(
    "SELECT skill_id, SUM(total) AS total, SUM(correct) AS correct FROM attempts WHERE user_id = ? GROUP BY skill_id",
    [userId],
  );
  return new Map(rows.map((row) => [row.skill_id, { total: Number(row.total) || 0, correct: Number(row.correct) || 0 }]));
}

export function answersConfidence(total: number): QuizConfidence {
  return total >= 5 ? "high" : total >= 3 ? "medium" : "low";
}
