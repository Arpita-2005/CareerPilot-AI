import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty, Meter } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { levelWord, nameOfSkill } from "@/lib/engine";
import {
  TARGET_ANSWERS,
  confidenceLabel,
  getQuizState,
  pickNext,
  quizItems,
  type QuizAnswer,
  type QuizMode,
  type QuizResult,
} from "@/lib/quiz";
import { answerAssessmentAction, startAssessmentAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

function parse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default async function QuizPage({
  params,
  searchParams,
}: {
  params: Promise<{ skillId: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const user = await requireUser();
  const { skillId } = await params;
  const { mode: rawMode } = await searchParams;
  const mode: QuizMode = rawMode === "verify" ? "verify" : "assess";

  const items = await quizItems(skillId);
  const name = await nameOfSkill(skillId);

  if (items.length === 0) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Skill check" title={name} lead="No questions for this skill yet." />
        <Empty
          title="This skill has no question bank yet"
          body="The roadmap still covers it with learning tasks and resources. Pick another skill to assess."
          cta={<Link href="/assessment" className="btn btn-primary">Back to assessment →</Link>}
        />
      </Shell>
    );
  }

  const state = await getQuizState(user.id, skillId, mode);

  if (!state) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead
          eyebrow={mode === "verify" ? "Verify a skill" : "Step 3 of 4"}
          title={name}
          lead={
            mode === "verify"
              ? "Three quick questions. Two correct confirms the skill and updates your readiness score."
              : "Six adaptive questions. The difficulty follows your answers and every explanation is shown immediately."
          }
        />
        <Card>
          <p className="small muted" style={{ margin: "0 0 14px" }}>
            {TARGET_ANSWERS[mode]} questions · about {mode === "verify" ? "2" : "4"} minutes · you can stop and resume at any point.
          </p>
          <form action={startAssessmentAction}>
            <input type="hidden" name="skillId" value={skillId} />
            <input type="hidden" name="mode" value={mode} />
            <SubmitButton className="btn btn-primary" pendingLabel="Starting…">
              {mode === "verify" ? "Start the check →" : "Start the quiz →"}
            </SubmitButton>
          </form>
        </Card>
        <div style={{ marginTop: 14 }}>
          <Link href="/assessment" className="small" style={{ color: "var(--accent)" }}>← Back to assessment</Link>
        </div>
      </Shell>
    );
  }

  const answers = parse<QuizAnswer[]>(state.answers, []);
  const result = parse<Partial<QuizResult>>(state.result, {});
  const asked = parse<string[]>(state.asked, []);

  if (typeof result.level === "number") {
    const delta = (result.after ?? 0) - (result.before ?? 0);
    const passed = Boolean(result.passed);
    return (
      <Shell user={user} active="/assessment">
        <PageHead
          eyebrow={mode === "verify" ? "Verified skill" : "Assessment result"}
          title={`${name}: ${levelWord(result.level)}`}
          lead={
            mode === "verify"
              ? passed
                ? "Passed — the skill is now verified and your readiness score has been updated."
                : "Not passed yet. Your level is unchanged, which keeps your readiness score honest."
              : "Your level is calculated from the questions you answered, not from clicks."
          }
        />

        <Card>
          <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <Badge tone={passed || mode === "assess" ? "good" : "warn"}>{levelWord(result.level)}</Badge>
            <Badge>{confidenceLabel(result.confidence ?? "low")}</Badge>
            <span className="tiny muted">
              Based on {result.total ?? answers.length} answers ({result.correct ?? 0} correct)
            </span>
          </div>

          <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Role readiness</div>
          <div className="row" style={{ gap: 12, alignItems: "baseline", margin: "6px 0 8px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "1.6rem", fontWeight: 700 }}>{result.after ?? 0}%</span>
            {delta !== 0 ? (
              <Badge tone={delta > 0 ? "good" : "warn"}>
                {delta > 0 ? "+" : ""}
                {delta}% {delta > 0 ? "up" : "down"} from {result.before ?? 0}%
              </Badge>
            ) : (
              <span className="tiny muted">unchanged from {result.before ?? 0}%</span>
            )}
          </div>
          <Meter value={result.after ?? 0} good={(result.after ?? 0) >= 50} />

          {mode === "verify" && !passed ? (
            <p className="small" style={{ margin: "14px 0 0", lineHeight: 1.6 }}>
              You answered {result.correct ?? 0} of {result.total ?? 3} correctly. Revisit the learning resource, then retry — two
              correct answers are needed to verify this skill.
            </p>
          ) : null}

          <div className="row" style={{ gap: 10, flexWrap: "wrap", marginTop: 18 }}>
            <Link href="/gap" className="btn btn-primary">See updated gaps →</Link>
            <Link href="/roadmap" className="btn btn-ghost">Open roadmap</Link>
            <Link href="/assessment" className="btn btn-ghost">Assess another skill</Link>
          </div>

          <form action={startAssessmentAction} style={{ marginTop: 14 }}>
            <input type="hidden" name="skillId" value={skillId} />
            <input type="hidden" name="mode" value={mode} />
            <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Resetting…">
              Retake {mode === "verify" ? "check" : "quiz"}
            </SubmitButton>
          </form>
        </Card>
      </Shell>
    );
  }

  const next = pickNext(items, asked, state.cursor);
  const last = answers[answers.length - 1];
  const lastItem = last ? items.find((item) => item.id === last.item_id) : undefined;
  const target = TARGET_ANSWERS[mode];

  if (!next) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Skill check" title={name} lead="No questions left in this session." />
        <Empty
          title="No more questions"
          body="This session has run out of questions. Start a fresh quiz to finish scoring this skill."
          cta={<Link href="/assessment" className="btn btn-primary">Back to assessment →</Link>}
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/assessment">
      <PageHead
        eyebrow={mode === "verify" ? "Verify a skill" : "Step 3 of 4"}
        title={name}
        lead={`Question ${answers.length + 1} of ${target} · difficulty ${next.difficulty}/5 · progress is saved after every answer.`}
      />

      {last && lastItem ? (
        <Card className="card-flat" style={{ marginBottom: 16, borderColor: last.correct ? "var(--good)" : "var(--bad)" }}>
          <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <Badge tone={last.correct ? "good" : "bad"}>{last.correct ? "Correct" : "Not quite"}</Badge>
            <span className="tiny muted">difficulty {last.difficulty}/5</span>
          </div>
          <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
            <strong>Why: </strong>
            {lastItem.explanation}
          </p>
          {!last.correct ? (
            <p className="tiny muted" style={{ margin: "8px 0 0" }}>
              Correct answer: {lastItem.options[lastItem.answer_index]}
            </p>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <div className="row" style={{ gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <span className="tiny mono muted">Q{answers.length + 1}</span>
          <span className="tiny muted">difficulty {next.difficulty}/5</span>
        </div>
        <p style={{ margin: "0 0 16px", lineHeight: 1.6 }}>{next.prompt}</p>

        <form action={answerAssessmentAction} className="stack">
          <input type="hidden" name="skillId" value={skillId} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="itemId" value={next.id} />
          {next.options.map((option, optionIndex) => (
            <label key={optionIndex} className="row" style={{ gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
              <input type="radio" name="choice" value={optionIndex} required style={{ marginTop: 4 }} />
              <span className="small" style={{ lineHeight: 1.55 }}>{option}</span>
            </label>
          ))}
          <div className="row" style={{ gap: 12, flexWrap: "wrap", marginTop: 6 }}>
            <SubmitButton className="btn btn-primary" pendingLabel="Checking…">Submit answer →</SubmitButton>
            <Link href="/assessment" className="small" style={{ color: "var(--accent)" }}>
              Quit and resume later
            </Link>
          </div>
        </form>
      </Card>
    </Shell>
  );
}
