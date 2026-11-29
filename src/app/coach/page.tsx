import { Shell, PageHead, Card, Badge, AiTag, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { all, parseJson } from "@/lib/db";
import { getProfile, latestGap, getRoadmap } from "@/lib/engine";
import { askCoachAction } from "@/lib/actions";
import { addCoachTaskAction } from "@/lib/engagement-actions";
import { SubmitButton, FormPending } from "@/components/submit";
import { isAIEnabled, aiProviderLabel } from "@/lib/ai";
import Link from "next/link";

export const dynamic = "force-dynamic";

type CoachMessage = {
  id: string;
  role: string;
  content: string;
  citations: string;
  generated_by: string;
  created_at: string;
};

const PROMPTS = [
  "What should I do next?",
  "Why is this skill blocking me?",
  "I only have 3 hours this week — what do I keep?",
  "Which project should I ship first?",
  "Am I ready to apply for internships?",
];

export default async function CoachPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const gap = await latestGap(user.id);
  const roadmap = await getRoadmap(user.id);
  const messages = (await all<CoachMessage>(
    "SELECT id, role, content, citations, generated_by, created_at FROM coach_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 20",
    [user.id],
  )).reverse();

  return (
    <Shell user={user} active="/coach">
      <PageHead
        eyebrow="Career coach"
        title="Grounded in your own plan"
        lead={
          <>
            The coach only sees your profile, gap analysis, roadmap and the curated resource catalogue — so it answers about
            your situation instead of giving generic advice.{" "}
            <Badge tone={isAIEnabled() ? "ai" : "rules"}>{isAIEnabled() ? aiProviderLabel() : "deterministic engine"}</Badge>
          </>
        }
      />

      {!profile?.onboarded || (!gap && !roadmap) ? (
        <Card className="card-flat" style={{ marginBottom: 16 }}>
          <p className="small muted" style={{ margin: 0 }}>
            The coach gets sharper once you have a target role and a gap analysis.{" "}
            <Link href="/explore" style={{ color: "var(--accent)" }}>Pick a role →</Link>
          </p>
        </Card>
      ) : null}

      <Card style={{ marginBottom: 16 }}>
        {messages.length === 0 ? (
          <Empty title="Ask your first question" body="Try one of the prompts below, or ask anything about your roadmap, gaps or projects." />
        ) : (
          <div className="stack">
            {messages.map((message) => {
              const isUser = message.role === "user";
              const citations = parseJson<string[]>(message.citations, []);
              return (
                <div
                  key={message.id}
                  className="card card-flat"
                  style={{
                    padding: 14,
                    borderColor: isUser ? "rgba(255,255,255,0.1)" : "rgba(124,140,255,0.35)",
                  }}
                >
                  <div className="spread" style={{ marginBottom: 6, gap: 10, flexWrap: "wrap" }}>
                    <span className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }}>
                      {isUser ? "You" : "Coach"}
                    </span>
                    {isUser ? null : <AiTag generatedBy={message.generated_by} />}
                  </div>
                  <p className="small" style={{ margin: 0, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{message.content}</p>
                  {isUser ? null : (
                    <form action={addCoachTaskAction} className="row" style={{ gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      <input
                        type="hidden"
                        name="title"
                        value={message.content.replace(/\s+/g, " ").replace(/[*#]/g, "").slice(0, 150)}
                      />
                      <SubmitButton className="btn btn-sm" pendingLabel="Adding…">
                        Add to my roadmap
                      </SubmitButton>
                    </form>
                  )}
                  {citations.length > 0 ? (
                    <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 10 }}>
                      {citations.slice(0, 5).map((citation) => (
                        <span key={citation} className="badge badge-rules">{citation}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <form action={askCoachAction} className="stack-sm">
          <label className="label" htmlFor="question">Your question</label>
          <textarea
            className="textarea"
            id="question"
            name="question"
            rows={3}
            maxLength={600}
            placeholder="e.g. I have exams for two weeks — how should I adjust my plan?"
            required
          />
          <FormPending label="Reading your readiness, gaps and next task…" />
          <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
            <SubmitButton pendingLabel="Thinking with your context…">Ask the coach →</SubmitButton>
            <span className="tiny muted">Answers cite your readiness, next task and gaps.</span>
          </div>
        </form>

        <div className="divider" />
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {PROMPTS.map((prompt) => (
            <form key={prompt} action={askCoachAction}>
              <SubmitButton className="chip" name="question" value={prompt} pendingLabel="…">
                {prompt}
              </SubmitButton>
            </form>
          ))}
        </div>
      </Card>
    </Shell>
  );
}
