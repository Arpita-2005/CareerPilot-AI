import { z } from "zod";
import { all, one, run, tx, uid, nowIso } from "./db";
import {
  buildGap,
  getInterests,
  getProfile,
  getRoadmap,
  getSkillRows,
  latestGap,
  levelWord,
  prettyInterest,
  resourcesForSkill,
  type GapAnalysis,
} from "./engine";

/**
 * Provider-agnostic AI layer.
 *
 * Any OpenAI-compatible chat endpoint works (Groq, Google AI Studio, OpenRouter,
 * local Ollama). The model is asked for JSON, validated with zod, repaired once
 * if invalid, and every call is logged to `ai_runs`. When no key is configured
 * the caller keeps the deterministic engine output and labels it honestly.
 */

const EXPLICIT_BASE_URL = process.env.LLM_BASE_URL?.trim();

/**
 * Google AI Studio (Gemini) exposes an OpenAI-compatible endpoint. When an
 * operator supplies a Gemini model but no explicit base URL, route there
 * instead of posting their Google key to the Groq default host.
 */
function resolveBaseUrl(): string {
  if (EXPLICIT_BASE_URL) return EXPLICIT_BASE_URL.replace(/\/+$/, "");
  const model = (process.env.GEMINI_MODEL || process.env.LLM_MODEL || "").toLowerCase();
  // A Gemini model, or a Google AI Studio key, means the Gemini endpoint.
  if (model.startsWith("gemini") || (process.env.GEMINI_API_KEY || "").trim().length > 0) {
    return "https://generativelanguage.googleapis.com/v1beta/openai";
  }
  return "https://api.groq.com/openai/v1";
}

const BASE_URL = resolveBaseUrl();
/** GEMINI_* is the documented pair; LLM_* is kept for existing deployments. */
const MODEL = process.env.GEMINI_MODEL || process.env.LLM_MODEL || "gemini-2.5-flash";
const API_KEY = process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || "";

/**
 * Ordered models to try for one generation.
 *
 * Provider capacity errors (503 "high demand", 429) and stalled requests are
 * common on free tiers, so a congested primary model degrades to a sibling
 * model instead of dropping the student back to the rules engine. Override the
 * order with LLM_FALLBACK_MODELS="model-a,model-b".
 */
function resolveModelChain(): string[] {
  const explicit = (process.env.LLM_FALLBACK_MODELS || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

  const fallbacks = explicit.length > 0
    ? explicit
    : MODEL.toLowerCase().startsWith("gemini")
      ? ["gemini-2.5-flash"]
      : [];

  return [MODEL, ...fallbacks.filter((model) => model !== MODEL)];
}

const MODEL_CHAIN = resolveModelChain();

/** Per-model deadline; a congested model must not consume the whole budget. */
const ATTEMPT_TIMEOUT_MS = 20_000;

/**
 * Model that last produced a valid answer for this process. Free-tier capacity
 * errors are sticky, so re-trying a congested primary on every request wastes
 * the deadline that the healthy model needs.
 */
let preferredModel: string | null = null;

function attemptOrder(): string[] {
  if (preferredModel && MODEL_CHAIN.includes(preferredModel)) {
    return [preferredModel, ...MODEL_CHAIN.filter((model) => model !== preferredModel)];
  }
  return MODEL_CHAIN;
}

export function isAIEnabled(): boolean {
  return API_KEY.trim().length > 0;
}

export function aiProviderLabel(): string {
  if (!isAIEnabled()) return "deterministic engine";
  try {
    return `${new URL(BASE_URL).hostname} · ${MODEL}`;
  } catch {
    return MODEL;
  }
}

type RunLog = {
  userId?: string;
  feature: string;
  status: "ok" | "error" | "fallback";
  latencyMs: number;
  error?: string;
  model?: string;
};

async function logRun(log: RunLog): Promise<void> {
  try {
    await run(
      "INSERT INTO ai_runs (id, user_id, feature, provider, model, latency_ms, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        uid("ai"),
        log.userId ?? null,
        log.feature,
        isAIEnabled() ? BASE_URL : "none",
        log.model ?? (isAIEnabled() ? MODEL : "rules-engine"),
        log.latencyMs,
        log.status,
        log.error ?? "",
        nowIso(),
      ],
    );
  } catch {
    // Logging must never break a user flow.
  }
}

async function chat(model: string, system: string, user: string, jsonMode: boolean, signal: AbortSignal): Promise<string> {
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 2000,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`LLM ${response.status}: ${detail.slice(0, 180)}`);
  }
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty completion");
  return content;
}

function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error("Response was not JSON");
  }
}

/**
 * Returns validated JSON, or null when AI is disabled / fails. Callers must
 * treat null as "keep the deterministic result" rather than an error.
 */
export async function generateJSON<T>(
  feature: string,
  schema: z.ZodType<T>,
  system: string,
  prompt: string,
  userId?: string,
): Promise<{ data: T; model: string } | null> {
  if (!isAIEnabled()) return null;

  const started = Date.now();
  const failures: string[] = [];

  for (const model of attemptOrder()) {
    const outcome = await attemptModel(model, system, prompt, schema);
    if ("data" in outcome) {
      preferredModel = model;
      await logRun({ userId, feature, status: "ok", latencyMs: Date.now() - started, model });
      return { data: outcome.data, model };
    }
    failures.push(outcome.error);
  }

  await logRun({
    userId,
    feature,
    status: failures.some((failure) => failure.includes("schema")) ? "fallback" : "error",
    latencyMs: Date.now() - started,
    error: failures.join(" | ").slice(0, 200),
    model: MODEL_CHAIN.join(" -> "),
  });
  return null;
}

/**
 * Parses a model reply against the schema. Malformed JSON is a retryable
 * condition, not a hard failure, so the repair attempt still gets a chance.
 */
function parseAgainst<T>(
  schema: z.ZodType<T>,
  raw: string,
): { ok: true; data: T } | { ok: false; error: string } {
  try {
    const parsed = schema.safeParse(extractJson(raw));
    if (parsed.success) return { ok: true, data: parsed.data };
    return {
      ok: false,
      error: parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
    };
  } catch {
    return { ok: false, error: "reply was not valid JSON" };
  }
}

/**
 * One model, one deadline, one schema repair. Never throws: a failure is
 * reported so the caller can move to the next model in the chain.
 */
async function attemptModel<T>(
  model: string,
  system: string,
  prompt: string,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { error: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);

  try {
    const raw = await chat(model, system, prompt, true, controller.signal);
    const first = parseAgainst(schema, raw);
    if (first.ok) return { data: first.data };

    // One repair attempt with the validation error as feedback.
    const repair = await chat(
      model,
      system,
      `${prompt}\n\nYour previous reply failed validation: ${first.error}\nReturn corrected JSON only, with no prose and no markdown fences.`,
      true,
      controller.signal,
    );
    const second = parseAgainst(schema, repair);
    if (second.ok) return { data: second.data };

    return { error: `${model}: schema validation failed twice` };
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 140) : "unknown error";
    return { error: `${model}: ${detail}` };
  } finally {
    clearTimeout(timeout);
  }
}

/* ---------------------------------------------------------- gap narrative */

const gapSchema = z.object({
  narrative: z.string().min(20).max(900),
  identified_gap: z.string().min(20).max(500),
  next_step: z.string().min(15).max(400),
});

export type GapNarrative = { narrative: string; identified_gap: string; next_step: string; generated_by: string; model: string };

/**
 * The engine has already computed the numbers. The model only explains them,
 * constrained to the computed facts and the curated resource catalog.
 */
export async function explainGap(userId: string, gap: GapAnalysis): Promise<GapNarrative> {
  const baseline: GapNarrative = {
    narrative: "",
    identified_gap: gap.identified_gap,
    next_step: gap.next_step,
    generated_by: "rules",
    model: "",
  };
  if (!isAIEnabled()) return baseline;

  const profile = await getProfile(userId);
  const interests = await getInterests(userId);
  const existing = gap.existing.slice(0, 6).map((item) => `${item.name} (${levelWord(item.effective_level)} vs ${levelWord(item.required_level)} needed)`);
  const gaps = gap.gaps.slice(0, 8).map(
    (item) =>
      `${item.name} | current ${levelWord(item.effective_level)} | target ${levelWord(item.required_level)} | importance ${item.importance}/5 | core ${item.is_core}`,
  );
  const resources = (await Promise.all(gap.gaps
    .slice(0, 4)
    .flatMap(async (item) => (await resourcesForSkill(item.skill_id)).map((res) => `${item.name}: ${res.title} (${res.provider})`))));

  const result = await generateJSON(
    "gap_narrative",
    gapSchema,
    `You are CareerPilot AI, a career mentor for technology students in India.
You are given computed facts about a student's skill gap for one target role. Never invent skills, scores or resources.
Use only the skills listed. Be specific, direct and encouraging without hype. Address the student as "you".
Write 3-4 sentences of explanation (narrative), one crisp sentence naming the gap (identified_gap), and one concrete immediate action (next_step).
Return JSON: {"narrative": string, "identified_gap": string, "next_step": string}`,
    `Student: ${profile?.degree ?? "student"} year ${profile?.year_of_study ?? "?"}, goal status ${profile?.goal_status ?? "unsure"}.
Interests: ${interests.map((i) => prettyInterest(i.interest)).join(", ") || "not specified"}.
Target role: ${gap.role.title} — ${gap.role.summary}
Computed readiness: ${gap.readiness}/100. Coverage: ${gap.coverage}%.
Skills already at level: ${existing.join("; ") || "none"}.
Gaps (highest priority first): ${gaps.join("; ") || "none"}.
Available resources: ${resources.join("; ") || "none"}.
Weekly availability: ${profile?.weekly_hours ?? 10}h for ${profile?.timeline_weeks ?? 12} weeks.`,
    userId,
  );

  if (!result) return baseline;
  return { ...result.data, generated_by: "ai", model: result.model };
}

/* -------------------------------------------------------- roadmap rationale */

const roadmapSchema = z.object({
  rationale: z.string().min(20).max(700),
  phase_notes: z.array(z.string().max(220)).max(6).default([]),
});

export async function explainRoadmap(
  userId: string,
  roleTitle: string,
  phases: Array<{ title: string; week_start: number; week_end: number; focus: string; tasks: Array<{ title: string; est_hours: number }> }>,
  weeklyHours: number,
  timelineWeeks: number,
): Promise<{ rationale: string; phase_notes: string[]; generated_by: string; model: string }> {
  const fallback = {
    rationale: `Sequenced ${phases.reduce((sum, phase) => sum + phase.tasks.length, 0)} tasks across ${phases.length} phases so that ${weeklyHours}h per week for ${timelineWeeks} weeks is enough to close the gaps in ${roleTitle}, with prerequisites first.`,
    phase_notes: [] as string[],
    generated_by: "rules",
    model: "",
  };
  if (!isAIEnabled()) return fallback;

  const result = await generateJSON(
    "roadmap_rationale",
    roadmapSchema,
    `You are CareerPilot AI. Explain a learning roadmap that has ALREADY been sequenced by a deterministic planner.
Do not add, remove or rename phases or tasks. Explain why this order works for this student, and how to use the time well.
Return JSON: {"rationale": string, "phase_notes": string[]} where rationale is 2-3 sentences and phase_notes has one short note per phase.`,
    `Role: ${roleTitle}. Availability: ${weeklyHours}h/week for ${timelineWeeks} weeks.
Phases:
${phases
  .map(
    (phase) =>
      `${phase.title} (weeks ${phase.week_start}-${phase.week_end}), focus: ${phase.focus || "consolidation"}, tasks: ${phase.tasks
        .map((task) => `${task.title} [${task.est_hours}h]`)
        .join("; ")}`,
  )
  .join("\n")}`,
    userId,
  );

  if (!result) return fallback;
  return { ...result.data, generated_by: "ai", model: result.model };
}

/* ------------------------------------------------------------------- coach */

/* ------------------------------------------------------- check-in summary */

const checkinSchema = z.object({
  summary: z.string().min(20).max(700),
});

export type CheckinContext = {
  roleTitle: string;
  readiness: number;
  hoursBefore: number;
  hoursAfter: number;
  weeksBefore: number;
  weeksAfter: number;
  finished: string;
  blocked: string;
  changed: string[];
};

/**
 * Explains a weekly check-in re-plan in plain language. The planner has already
 * moved the work; the model only explains what changed and why, so a failed call
 * costs a sentence, never the student's plan.
 */
export async function explainCheckin(
  userId: string,
  ctx: CheckinContext,
): Promise<{ summary: string; generated_by: string; model: string }> {
  const hoursShift =
    ctx.hoursAfter === ctx.hoursBefore
      ? `Your plan still assumes ${ctx.hoursAfter} hours a week`
      : `Your plan now assumes ${ctx.hoursAfter} hours a week instead of ${ctx.hoursBefore}`;
  const weekShift =
    ctx.weeksAfter === ctx.weeksBefore
      ? `over the same ${ctx.weeksAfter} weeks`
      : `spread over ${ctx.weeksAfter} weeks instead of ${ctx.weeksBefore}`;
  const changedText = ctx.changed.slice(0, 2).join("; ");
  const fallback = {
    summary: `${hoursShift}, ${weekShift}.${changedText ? ` Main change: ${changedText}.` : ""}${
      ctx.blocked ? ` I kept the lighter tasks first because you mentioned: ${ctx.blocked.slice(0, 120)}.` : ""
    } Everything you already finished still counts toward ${ctx.roleTitle}.`,
    generated_by: "rules",
    model: "",
  };
  if (!isAIEnabled()) return fallback;

  const result = await generateJSON(
    "checkin_summary",
    checkinSchema,
    `You are CareerPilot AI, a calm mentor for technology students in India.
You are given a weekly check-in and a re-plan that ALREADY happened. Never invent tasks, scores or resources.
Write 2-3 short sentences in plain English, no jargon, no markdown, no lists. Address the student as "you".
Say what changed in their plan and why, refer to their blocker or finished work if given, and state that completed work is kept.
Return JSON: {"summary": string}`,
    `Target role: ${ctx.roleTitle}. Readiness: ${ctx.readiness}/100 (rules engine, unchanged by clicks).
Hours per week: ${ctx.hoursBefore} -> ${ctx.hoursAfter}. Weeks: ${ctx.weeksBefore} -> ${ctx.weeksAfter}.
Student finished: ${ctx.finished || "nothing reported"}.
Student was blocked by: ${ctx.blocked || "nothing reported"}.
Plan changes: ${ctx.changed.slice(0, 6).join("; ") || "tasks re-sequenced to the new weekly hours"}.`,
    userId,
  );

  if (!result) return fallback;
  return { summary: result.data.summary, generated_by: "ai", model: result.model };
}

export type CoachReply = { answer: string; citations: string[]; generated_by: string; model: string };

/**
 * Grounded coach: the only context it receives is this student's own profile,
 * gap, roadmap and the curated resource catalog, so it cannot drift into
 * generic career advice or invent links.
 */
export async function coachAnswer(userId: string, question: string): Promise<CoachReply> {
  const profile = await getProfile(userId);
  const gap = await latestGap(userId);
  const roadmap = await getRoadmap(userId);
  const skills = (await getSkillRows(userId))
    .sort((a, b) => b.effective_level - a.effective_level)
    .slice(0, 10);

  const context = [
    `Profile: ${profile?.degree ?? "unknown degree"}, year ${profile?.year_of_study ?? "?"}, goal status ${profile?.goal_status ?? "unsure"}, ${profile?.weekly_hours ?? 10}h/week, ${profile?.timeline_weeks ?? 12}-week horizon.`,
    `Target role: ${gap?.role.title ?? roadmap?.role.title ?? "not selected"}.`,
    gap ? `Readiness ${gap.readiness}/100. Gaps: ${gap.gaps.slice(0, 6).map((g) => g.name).join(", ") || "none"}.` : "No gap analysis yet.",
    `Skills: ${skills.map((s) => `${s.name} ${levelWord(s.effective_level)}`).join("; ") || "none recorded"}.`,
    roadmap
      ? `Current roadmap phase: ${roadmap.phases.find((p) => p.tasks.some((t) => t.status !== "done"))?.title ?? "all phases done"}; ${roadmap.totals.done}/${roadmap.totals.tasks} tasks done.`
      : "No roadmap yet.",
    `Resource catalog: ${(await all<{ title: string; provider: string; url: string }>("SELECT title, provider, url FROM resources LIMIT 24"))
      .map((r) => `${r.title} (${r.provider})`)
      .join("; ")}`,
  ].join("\n");

  const fallback = buildFallbackCoach(question, gap, roadmap);

  if (!isAIEnabled()) return fallback;

  const schema = z.object({
    answer: z.string().min(10).max(1200),
    citations: z.array(z.string().max(80)).max(5).default([]),
    on_topic: z.boolean().default(true),
  });

  const result = await generateJSON(
    "coach",
    schema,
    `You are CareerPilot AI's career coach for technology students.
Rules:
- Answer ONLY from the STUDENT CONTEXT. If the question is unrelated to this student's career plan (general chit-chat, other people, coding homework, anything outside career development), set on_topic=false and answer with one short sentence redirecting to their plan.
- Never invent skills, scores, resources or URLs. Cite the profile facts you used.
- Be concrete: prefer a next action over general encouragement.
- 2-5 sentences. Plain text, no markdown headers.
Return JSON: {"answer": string, "citations": string[], "on_topic": boolean}`,
    `STUDENT CONTEXT:\n${context}\n\nQUESTION: ${question}`,
    userId,
  );

  if (!result) return fallback;
  return {
    answer: result.data.answer,
    citations: result.data.citations,
    generated_by: "ai",
    model: result.model,
  };
}

function buildFallbackCoach(
  question: string,
  gap: Awaited<ReturnType<typeof latestGap>>,
  roadmap: Awaited<ReturnType<typeof getRoadmap>>,
): CoachReply {
  const q = question.toLowerCase();
  const citations: string[] = [];

  const nextTask = roadmap?.phases.flatMap((p) => p.tasks).find((t) => t.status !== "done");
  if (gap) citations.push(`Readiness ${gap.readiness}/100 for ${gap.role.title}`);
  if (nextTask) citations.push(`Next task: ${nextTask.title}`);

  if (/what.*(next|now)|start|begin|where do i/.test(q)) {
    return {
      answer: nextTask
        ? `Your next concrete step is "${nextTask.title}" (${nextTask.est_hours}h). ${
            nextTask.resource_title ? `Use ${nextTask.resource_title} for it. ` : ""
          }Finish that before adding anything new — your plan is sequenced so each phase builds on the previous one.`
        : `Generate a roadmap for your target role first; once it exists I can point at the exact next task.`,
      citations,
      generated_by: "rules",
      model: "",
    };
  }

  if (/gap|weak|missing|lack/.test(q)) {
    return {
      answer: gap
        ? `Your biggest gaps for ${gap.role.title} are ${gap.gaps.slice(0, 3).map((g) => g.name).join(", ")}. ${gap.next_step}`
        : `Run the gap analysis first — without it I would only be guessing what you are missing.`,
      citations,
      generated_by: "rules",
      model: "",
    };
  }

  if (/time|hour|week|schedule|busy/.test(q)) {
    return {
      answer: roadmap
        ? `Your plan assumes ${roadmap.weekly_hours}h/week over ${roadmap.timeline_weeks} weeks. If your availability changed, update it in your profile and re-plan — the roadmap re-sequences instead of silently falling behind.`
        : `Set your weekly hours in your profile, then generate a roadmap: the plan is built around the time you actually have.`,
      citations,
      generated_by: "rules",
      model: "",
    };
  }

  if (/project|portfolio/.test(q)) {
    return {
      answer: `Pick the top project on your Projects page: it is matched to your highest-priority gaps, and the rubric tells you when it is portfolio-ready. Build it, publish it, then mark it built.`,
      citations,
      generated_by: "rules",
      model: "",
    };
  }

  return {
    answer: gap
      ? `Right now you are ${gap.readiness}% ready for ${gap.role.title}. ${
          nextTask ? `The next task in your plan is "${nextTask.title}".` : "Generate a roadmap to get a task-by-task plan."
        } Ask me about your gaps, your schedule or which project to build next.`
      : `Start with career discovery to choose a target role, then run the skill assessment so I can analyse your gaps.`,
    citations,
    generated_by: "rules",
    model: "",
  };
}

/* -------------------------------------------------------- interview feedback */

const feedbackSchema = z.object({
  score: z.number().min(0).max(5),
  strengths: z.array(z.string().max(200)).max(3).default([]),
  improvements: z.array(z.string().max(200)).max(3).default([]),
  model_answer_outline: z.array(z.string().max(200)).max(5).default([]),
});

export async function scoreInterviewAnswer(
  userId: string,
  question: string,
  rubric: string,
  answer: string,
): Promise<z.infer<typeof feedbackSchema> & { generated_by: string; model: string }> {
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const fallback = {
    score: Math.max(1, Math.min(5, Math.round(words / 30))),
    strengths: words > 40 ? ["Answer has enough detail to evaluate"] : [],
    improvements: [
      words < 40 ? "Expand the answer: aim for 100-150 words with a concrete example." : "Add a measurable outcome to your example.",
      "Structure it as situation → action → result.",
    ],
    model_answer_outline: [
      "State the situation and why it mattered",
      "Describe what you specifically did",
      "Explain the trade-off you chose",
      "Give the measurable result",
    ],
    generated_by: "rules",
    model: "",
  };
  if (!isAIEnabled()) return fallback;

  const result = await generateJSON(
    "interview_feedback",
    feedbackSchema,
    `You are an interview coach for technology students. Score the answer against the rubric on a 0-5 scale.
Be specific about what is missing. Never invent facts about the candidate beyond their answer.
Return JSON: {"score": number, "strengths": string[], "improvements": string[], "model_answer_outline": string[]}`,
    `QUESTION: ${question}\nRUBRIC: ${rubric}\nCANDIDATE ANSWER: ${answer}`,
    userId,
  );
  if (!result) return fallback;
  return { ...result.data, generated_by: "ai", model: result.model };
}

export async function aiUsageSummary(userId: string) {
  return await all<{ feature: string; provider: string; model: string; status: string; latency_ms: number; created_at: string }>(
    "SELECT feature, provider, model, status, latency_ms, created_at FROM ai_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 10",
    [userId],
  );
}


/* -------------------------------------------- match & activity explanations */

const noteEntry = z.object({
  id: z.string().min(1).max(80),
  why: z.string().min(8).max(420),
  proof: z.string().max(280).default(""),
});

/**
 * Models drift on field naming and occasionally leave the proof empty. Normalise
 * the common aliases instead of discarding an otherwise useful explanation.
 */
const notesSchema = z.object({
  notes: z
    .array(
      z.preprocess((raw) => {
        if (!raw || typeof raw !== "object") return raw;
        const entry = raw as Record<string, unknown>;
        return {
          id: entry.id ?? entry.project_id ?? entry.role_id ?? entry.title,
          why: entry.why ?? entry.reason ?? entry.explanation ?? entry.why_it_fits,
          proof: entry.proof ?? entry.evidence ?? entry.proof_they_have ?? "",
        };
      }, noteEntry),
    )
    .min(1)
    .max(8),
});

export type AiNote = { why: string; proof: string };
export type StoredNote = AiNote & { generated_by: string; model: string };
export type NotesResult = { notes: Record<string, AiNote>; generated_by: "ai" | "rules"; model: string };

type NoteItem = { id: string; title: string; detail: string };

const NOTE_FRAMING: Record<"role" | "project" | "task", { feature: string; label: string; ask: string }> = {
  role: {
    feature: "explain_roles",
    label: "career matches",
    ask: "For each career, explain why it fits this student's interests, current skills and goal, and name the strongest evidence they already have for it.",
  },
  project: {
    feature: "explain_projects",
    label: "project matches",
    ask: "For each project, explain why it closes this student's specific gaps and what portfolio proof it produces.",
  },
  task: {
    feature: "explain_activities",
    label: "learning activities",
    ask: "For each activity, explain why it is the right next step for this student and how they will know they have done it well.",
  },
};

/**
 * Explains items the deterministic engine already selected.
 *
 * Ranking stays in the rules engine so results are reproducible; the model is
 * only allowed to justify the given ids, and any id it invents is discarded.
 * Without a provider key this returns an empty set and the engine's own
 * rationale stays on screen, so nothing is ever fabricated.
 */
export async function explainMatches(
  userId: string,
  kind: "role" | "project" | "task",
  items: NoteItem[],
): Promise<NotesResult> {
  const empty: NotesResult = { notes: {}, generated_by: "rules", model: "" };
  if (!isAIEnabled() || items.length === 0) return empty;

  const profile = await getProfile(userId);
  const interests = await getInterests(userId);
  const framing = NOTE_FRAMING[kind];

  const result = await generateJSON(
    framing.feature,
    notesSchema,
    `You are CareerPilot AI, a career mentor for technology students in India.
You explain ${framing.label} that a deterministic scoring engine has already selected. Never invent items, skills, scores or resources; only use the ids given.
Never claim the student has a skill that is not listed as held. Address the student as "you". Be specific and concrete, no hype.
${framing.ask}
Return JSON: {"notes": [{"id": string, "why": string, "proof": string}]} with exactly one entry per item.`,
    `Student: ${profile?.degree ?? "student"} year ${profile?.year_of_study ?? "?"}, goal status ${profile?.goal_status ?? "unsure"}.
Interests: ${interests.map((row) => prettyInterest(row.interest)).join(", ") || "not specified"}.
Items (id | title | computed detail):
${items.map((item) => `${item.id} | ${item.title} | ${item.detail}`).join("\n")}`,
    userId,
  );

  if (!result) return empty;

  const allowed = new Set(items.map((item) => item.id));
  const notes: Record<string, AiNote> = {};
  for (const note of result.data.notes) {
    if (allowed.has(note.id) && !notes[note.id]) {
      notes[note.id] = { why: note.why.trim(), proof: note.proof.trim() };
    }
  }
  if (Object.keys(notes).length === 0) return empty;
  return { notes, generated_by: "ai", model: result.model };
}

export async function saveNotes(userId: string, kind: string, result: NotesResult): Promise<void> {
  await tx(async () => {
    await run("DELETE FROM ai_notes WHERE user_id = ? AND kind = ?", [userId, kind]);
    for (const [refId, note] of Object.entries(result.notes)) {
      await run(
        "INSERT INTO ai_notes (id, user_id, kind, ref_id, why, proof, generated_by, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [uid("note"), userId, kind, refId, note.why, note.proof, result.generated_by, result.model, nowIso()],
      );
    }
  });
}

export async function getNotes(userId: string, kind: string): Promise<Record<string, StoredNote>> {
  const rows = await all<{ ref_id: string; why: string; proof: string; generated_by: string; model: string }>(
    "SELECT ref_id, why, proof, generated_by, model FROM ai_notes WHERE user_id = ? AND kind = ?",
    [userId, kind],
  );
  const out: Record<string, StoredNote> = {};
  for (const row of rows) {
    out[row.ref_id] = { why: row.why, proof: row.proof, generated_by: row.generated_by, model: row.model };
  }
  return out;
}
