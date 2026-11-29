import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { assessmentSkills, buildGap, getProfile, levelWord } from "@/lib/engine";
import { attemptSummary, answersConfidence, confidenceLabel, quizProgress } from "@/lib/quiz";
import { startAssessmentAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

export default async function AssessmentPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;

  if (!roleId) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Assess" title="Skill assessment" lead="Short, adaptive quizzes for your target role." />
        <Empty
          title="Pick a target role first"
          body="The assessment selects the skills that matter for your chosen role, so choose one during career discovery."
          cta={<Link href="/explore" className="btn btn-primary">Explore career paths →</Link>}
        />
      </Shell>
    );
  }

  const [skills, attempts, gap] = await Promise.all([
    assessmentSkills(user.id, roleId, 12),
    attemptSummary(user.id),
    buildGap(user.id, roleId),
  ]);

  const requiredCount = gap.gaps.length + gap.existing.length;

  if (skills.length === 0) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Assess" title="Skill assessment" lead="No question bank for this role yet." />
        <Empty
          title="No questions for these skills yet"
          body="Every skill for this role is already scored, or has no question bank. Re-run the gap analysis to see where you stand."
          cta={<Link href="/gap" className="btn btn-primary">Open gap analysis →</Link>}
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/assessment">
      <PageHead
        eyebrow="Assess"
        title="Prove what you know"
        lead="One short quiz per skill. Questions adapt to your answers and you see why after each one. Stop anytime — progress is saved."
      />

      <div className="row" style={{ gap: 10, flexWrap: "wrap", margin: "18px 0" }}>
        <Badge>{skills.length} skills with a question bank</Badge>
        {requiredCount > skills.length ? (
          <span className="tiny muted">
            {requiredCount - skills.length} more skills are needed for this role but have no questions yet — the roadmap still covers
            them.
          </span>
        ) : null}
      </div>

      <div className="stack">
        {skills.map((skill) => {
          const summary = attempts.get(skill.skill_id);
          const based = summary?.total ?? 0;
          const confidence = answersConfidence(based);
          return (
            <SkillRow
              key={skill.skill_id}
              userId={user.id}
              skillId={skill.skill_id}
              name={skill.name}
              current={skill.current}
              based={based}
              correct={summary?.correct ?? 0}
              confidenceLabelText={confidenceLabel(confidence)}
            />
          );
        })}
      </div>
    </Shell>
  );
}

async function SkillRow({
  userId,
  skillId,
  name,
  current,
  based,
  correct,
  confidenceLabelText,
}: {
  userId: string;
  skillId: string;
  name: string;
  current: number;
  based: number;
  correct: number;
  confidenceLabelText: string;
}) {
  const progress = await quizProgress(userId, skillId, "assess");
  const inProgress = progress.answered > 0 && !progress.finished;
  const action = progress.finished ? "Retake" : inProgress ? "Continue" : "Start";

  return (
    <Card>
      <div className="spread" style={{ gap: 14, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ maxWidth: 560 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
            <strong style={{ fontSize: "1.02rem" }}>{name}</strong>
            <Badge tone={current >= 4 ? "good" : current >= 3 ? "warn" : ""}>Current: {levelWord(current)}</Badge>
            {inProgress ? <Badge tone="warn">{progress.answered} of {progress.target} answered — saved</Badge> : null}
          </div>
          <div className="tiny muted">
            {based > 0
              ? `Based on ${based} answers (${correct} correct) · ${confidenceLabelText}`
              : "Not assessed yet — 6 adaptive questions, about 4 minutes."}
          </div>
        </div>

        <form action={startAssessmentAction}>
          <input type="hidden" name="skillId" value={skillId} />
          <input type="hidden" name="mode" value="assess" />
          <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Opening…">
            {action} quiz →
          </SubmitButton>
        </form>
      </div>
    </Card>
  );
}
