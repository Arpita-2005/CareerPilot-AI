import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty, ErrorNote, AiTag } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { all, parseJson } from "@/lib/db";
import { getProfile, interviewQuestions } from "@/lib/engine";
import { practiceAnswerAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

type PracticeRow = {
  id: string;
  answer: string;
  feedback: string;
  score: number;
  created_at: string;
  prompt: string;
};

type Feedback = {
  strengths: string[];
  improvements: string[];
  outline: string[];
  generated_by: string;
  model: string;
};

export default async function InterviewPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;

  if (!roleId) {
    return (
      <Shell user={user} active="/interview">
        <PageHead eyebrow="Interview practice" title="Practise the questions that expose your gaps" lead="Scored against a rubric." />
        <Empty
          title="Choose a target role first"
          body="Practice questions are chosen to probe the skills your target role needs, so it needs a target."
          cta={<Link href="/explore" className="btn btn-primary">Explore career paths →</Link>}
        />
      </Shell>
    );
  }

  const questions = await interviewQuestions(user.id, roleId, 6);
  const history = await all<PracticeRow>(
    `SELECT p.id, p.answer, p.feedback, p.score, p.created_at, q.prompt
     FROM interview_practice p JOIN interview_questions q ON q.id = p.question_id
     WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT 5`,
    [user.id],
  );

  return (
    <Shell user={user} active="/interview">
      <PageHead
        eyebrow="Interview practice"
        title="Practise the questions that expose your gaps"
        lead="Questions are ordered so the ones targeting your current gaps come first. Answers are scored against a rubric, not on style alone."
      />

      <ErrorNote code={error} />

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          {questions.map((question) => (
            <Card key={question.id}>
              <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                <Badge>{question.type}</Badge>
                <Badge>level {question.level}</Badge>
                {question.targets_gap ? <Badge tone="warn">targets your gap</Badge> : null}
                <span className="tiny muted">{question.skill}</span>
              </div>
              <p style={{ margin: "0 0 10px", lineHeight: 1.55 }}>{question.prompt}</p>
              <details style={{ marginBottom: 10 }}>
                <summary className="tiny muted" style={{ cursor: "pointer" }}>What a strong answer covers</summary>
                <p className="small muted" style={{ margin: "8px 0 0", lineHeight: 1.55 }}>{question.rubric}</p>
              </details>
              <form action={practiceAnswerAction} className="stack-sm">
                <input type="hidden" name="questionId" value={question.id} />
                <textarea
                  className="textarea"
                  name="answer"
                  rows={4}
                  minLength={10}
                  maxLength={4000}
                  placeholder="Answer as you would out loud — structure it: situation, what you did, result."
                  required
                />
                <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Scoring your answer…">
                  Get feedback →
                </SubmitButton>
              </form>
            </Card>
          ))}
        </div>

        <div className="stack">
          <Card>
            <h2 style={{ margin: "0 0 4px", fontSize: "1.02rem" }}>Your last attempts</h2>
            <p className="small muted" style={{ margin: "0 0 14px" }}>Scored 1–5 against the rubric for that question.</p>
            {history.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>No attempts yet — answer one question on the left to start.</p>
            ) : (
              <div className="stack">
                {history.map((attempt) => {
                  const feedback = parseJson<Feedback>(attempt.feedback, {
                    strengths: [],
                    improvements: [],
                    outline: [],
                    generated_by: "rules",
                    model: "",
                  });
                  return (
                    <div key={attempt.id} className="card card-flat" style={{ padding: 14 }}>
                      <div className="spread" style={{ gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
                        <Badge tone={attempt.score >= 4 ? "good" : attempt.score >= 3 ? "warn" : "bad"}>
                          {attempt.score}/5
                        </Badge>
                        <span className="tiny muted">{new Date(attempt.created_at).toLocaleDateString()}</span>
                      </div>
                      <p className="small" style={{ margin: "0 0 8px", fontWeight: 600 }}>{attempt.prompt}</p>
                      {feedback.strengths.length > 0 ? (
                        <p className="small diff-add" style={{ margin: "0 0 4px" }}>+ {feedback.strengths.join(" · ")}</p>
                      ) : null}
                      {feedback.improvements.length > 0 ? (
                        <p className="small diff-remove" style={{ margin: "0 0 4px" }}>− {feedback.improvements.join(" · ")}</p>
                      ) : null}
                      {feedback.outline.length > 0 ? (
                        <ul className="list-reset small muted" style={{ margin: "8px 0 0", lineHeight: 1.55 }}>
                          {feedback.outline.slice(0, 4).map((line) => (
                            <li key={line}>• {line}</li>
                          ))}
                        </ul>
                      ) : null}
                      <div style={{ marginTop: 8 }}>
                        <AiTag generatedBy={feedback.generated_by} model={feedback.model} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </Shell>
  );
}
