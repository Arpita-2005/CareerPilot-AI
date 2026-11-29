import Link from "next/link";
import { Shell, PageHead, Card, Badge, AiTag, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { all, parseJson } from "@/lib/db";
import { getProfile, latestGap, getRoadmap } from "@/lib/engine";
import { askCoachAction } from "@/lib/actions";
import { addCoachTaskAction } from "@/lib/engagement-actions";
import { SubmitButton, FormPending } from "@/components/submit";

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
      <PageHead title="Coach" lead="Answers use your own plan, skills and next task — never generic advice." />

      {!profile?.onboarded || (!gap && !roadmap) ? (
        <div className="banner" style={{ marginBottom: 16 }}>
          <span className="small" style={{ flex: "1 1 240px" }}>
            The coach gets sharper once you pick a goal and check your skills.
          </span>
          <Link href="/explore" className="btn btn-ghost btn-sm">
            Pick a career
          </Link>
        </div>
      ) : null}

      <Card style={{ marginBottom: 16 }}>
        {messages.length === 0 ? (
          <Empty
            title="Ask your first question"
            body="Start with one of the suggestions below, or ask anything about your plan."
          />
        ) : (
          <div className="thread">
            {messages.map((message) => {
              const isUser = message.role === "user";
              const citations = parseJson<string[]>(message.citations, []);
              return (
                <div key={message.id} className={`bubble${isUser ? " bubble-user" : ""}`}>
                  <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{message.content}</p>
                  {isUser ? null : (
                    <div className="bubble-meta">
                      <AiTag generatedBy={message.generated_by} />
                      {citations.length > 0 ? <span>Cites: {citations.slice(0, 3).join(" · ")}</span> : null}
                    </div>
                  )}
                  {isUser ? null : (
                    <form action={addCoachTaskAction} style={{ marginTop: 12 }}>
                      <input
                        type="hidden"
                        name="title"
                        value={message.content.replace(/\s+/g, " ").replace(/[*#]/g, "").slice(0, 150)}
                      />
                      <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Adding…">
                        Add to my plan
                      </SubmitButton>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card>
        <div className="chips" style={{ marginBottom: 14 }}>
          {PROMPTS.map((prompt) => (
            <form key={prompt} action={askCoachAction}>
              <SubmitButton className="chip-suggest" name="question" value={prompt} pendingLabel="…">
                {prompt}
              </SubmitButton>
            </form>
          ))}
        </div>

        <form action={askCoachAction} className="stack-sm">
          <label className="label" htmlFor="question">
            Your question
          </label>
          <textarea
            className="textarea"
            id="question"
            name="question"
            rows={3}
            maxLength={600}
            placeholder="e.g. I have exams for two weeks — how should I adjust my plan?"
            required
          />
          <FormPending label="Reading your skills and next task…" />
          <SubmitButton pendingLabel="Thinking…" className="btn btn-primary btn-wide">
            Ask the coach
          </SubmitButton>
        </form>
      </Card>
    </Shell>
  );
}
