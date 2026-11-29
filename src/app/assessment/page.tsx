import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { assessmentSkills, buildGap, getProfile, resourcesForSkill } from "@/lib/engine";
import { attemptSummary, answersConfidence, confidenceLabel, quizProgress } from "@/lib/quiz";
import { startAssessmentAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";
import { levelStep } from "@/components/ring";

export const dynamic = "force-dynamic";

const STEPS = ["None", "Basic", "Working", "Strong"];

export default async function AssessmentPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;

  if (!roleId) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead title="Skills" lead="Short quizzes that prove what you already know." />
        <Empty
          title="Choose a career goal first"
          body="We show the skills that matter for your goal, so pick one and we will list them here."
          cta={
            <Link href="/explore" className="btn btn-primary">
              See career options
            </Link>
          }
        />
      </Shell>
    );
  }

  const [skills, attempts, gap] = await Promise.all([
    assessmentSkills(user.id, roleId, 12),
    attemptSummary(user.id),
    buildGap(user.id, roleId),
  ]);

  const requiredBySkill = new Map(
    [...gap.gaps, ...gap.existing].map((item) => [item.skill_id, item.required_level]),
  );
  const requiredCount = gap.gaps.length + gap.existing.length;
  const readyCount = gap.existing.length;

  if (skills.length === 0) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead title="Skills" lead="No questions for this role yet." />
        <Empty
          title="Nothing left to test here"
          body="Every skill for this goal is already scored. Open your plan to keep learning."
          cta={
            <Link href="/roadmap" className="btn btn-primary">
              Open my plan
            </Link>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/assessment">
      <PageHead
        title="Skills"
        lead={`${readyCount} of ${requiredCount} skills are ready for ${gap.role.title}. Tap a skill to test it.`}
      />

      <div className="stack">
        {skills.map((skill) => {
          const summary = attempts.get(skill.skill_id);
          const based = summary?.total ?? 0;
          const required = requiredBySkill.get(skill.skill_id) ?? 3;
          return (
            <SkillRow
              key={skill.skill_id}
              userId={user.id}
              skillId={skill.skill_id}
              name={skill.name}
              current={skill.current}
              required={required}
              based={based}
              correct={summary?.correct ?? 0}
              confidenceLabelText={confidenceLabel(answersConfidence(based))}
            />
          );
        })}
      </div>

      {requiredCount > skills.length ? (
        <p className="small muted" style={{ marginTop: 16 }}>
          {requiredCount - skills.length} more skills are needed for this goal and have no quiz yet — your plan still covers
          them.
        </p>
      ) : null}

      <p className="small muted" style={{ marginTop: 16 }}>
        Levels stay honest: without a correct hard question a skill stops at Working, so nobody looks like an expert after two
        easy ones.
      </p>
    </Shell>
  );
}

async function SkillRow({
  userId,
  skillId,
  name,
  current,
  required,
  based,
  correct,
  confidenceLabelText,
}: {
  userId: string;
  skillId: string;
  name: string;
  current: number;
  required: number;
  based: number;
  correct: number;
  confidenceLabelText: string;
}) {
  const [progress, resources] = await Promise.all([
    quizProgress(userId, skillId, "assess"),
    resourcesForSkill(skillId),
  ]);
  const inProgress = progress.answered > 0 && !progress.finished;
  const action = progress.finished ? "Retake quiz" : inProgress ? "Continue quiz" : "Take quiz";
  const step = levelStep(current);
  const status = based === 0 ? "Not assessed" : current >= required ? "Ready" : "Needs work";
  const statusTone = status === "Ready" ? "good" : status === "Needs work" ? "warn" : "";

  return (
    <Card className="skill-row">
      <div className="skill-head">
        <div>
          <div className="skill-name">{name}</div>
          <div className="small muted" style={{ marginTop: 2 }}>
            {based > 0
              ? `Based on ${based} answer${based === 1 ? "" : "s"} · ${confidenceLabelText}`
              : "Not assessed yet — 6 questions, about 4 minutes"}
          </div>
        </div>
        <Badge tone={statusTone}>{status}</Badge>
      </div>

      <div>
        <div className="levels">
          {STEPS.map((label, index) => (
            <span key={label} className={index <= step && current > 0 ? "level level-on" : "level"} />
          ))}
        </div>
        <div className="level-labels" style={{ marginTop: 6 }}>
          {STEPS.map((label, index) => (
            <span key={label} className={index === step && current > 0 ? "level-current" : undefined}>
              {label}
            </span>
          ))}
        </div>
      </div>

      <details className="skill-detail">
        <summary>
          {inProgress ? `Continue (${progress.answered} of ${progress.target} answered)` : "Take the quiz or see resources"}
        </summary>
        <div className="skill-detail-body">
          <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <form action={startAssessmentAction}>
              <input type="hidden" name="skillId" value={skillId} />
              <input type="hidden" name="mode" value="assess" />
              <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Opening…">
                {action}
              </SubmitButton>
            </form>
            {based > 0 ? (
              <span className="small muted">
                {correct} of {based} correct so far
              </span>
            ) : null}
          </div>

          {resources.length > 0 ? (
            <div>
              <p className="small" style={{ margin: "0 0 6px", fontWeight: 600 }}>
                Free resources
              </p>
              <div className="stack-sm">
                {resources.slice(0, 3).map((resource) => (
                  <a
                    key={resource.url}
                    href={resource.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="icon-link"
                  >
                    <span aria-hidden="true">↗</span>
                    <span>
                      {resource.title} <span className="muted">· {resource.provider}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </details>
    </Card>
  );
}
