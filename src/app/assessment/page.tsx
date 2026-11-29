import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty, StepDots } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { assessmentSkills, getProfile, levelWord } from "@/lib/engine";
import { submitAssessmentAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

export default async function AssessmentPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;

  if (!roleId) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Step 3 of 4" title="Skill assessment" lead="Scored questions for your target role." />
        <Empty
          title="Pick a target role first"
          body="The assessment selects the skills that matter for your chosen role, so choose one during career discovery."
          cta={<Link href="/explore" className="btn btn-primary">Explore career paths →</Link>}
        />
      </Shell>
    );
  }

  const skills = await assessmentSkills(user.id, roleId, 6);
  const totalItems = skills.reduce((sum, skill) => sum + skill.items.length, 0);

  if (skills.length === 0) {
    return (
      <Shell user={user} active="/assessment">
        <PageHead eyebrow="Step 3 of 4" title="Skill assessment" lead="No unanswered skills found for this role." />
        <Empty
          title="Nothing left to assess"
          body="Every skill for this role already has a scored result. Re-run the gap analysis to see where you stand, or explore another role."
          cta={<Link href="/gap" className="btn btn-primary">Open gap analysis →</Link>}
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/assessment">
      <PageHead
        eyebrow="Step 3 of 4"
        title="Prove what you know"
        lead={
          <>
            {totalItems} questions across {skills.length} skills for your target role. Answer honestly — a wrong answer lowers your
            estimate, which makes your roadmap more accurate, not worse.
          </>
        }
      />

      <StepDots steps={["Profile", "Discover", "Assess", "Roadmap"]} current={2} />

      <form action={submitAssessmentAction} className="stack" style={{ marginTop: 20 }}>
        {skills.map((skill, skillIndex) => (
          <Card key={skill.skill_id}>
            <div className="spread" style={{ marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, fontSize: "1.02rem" }}>
                <span className="mono muted" style={{ marginRight: 8 }}>{String(skillIndex + 1).padStart(2, "0")}</span>
                {skill.name}
              </h2>
              <Badge>Current: {levelWord(skill.current)}</Badge>
            </div>

            <div className="stack">
              {skill.items.map((item, itemIndex) => (
                <div key={item.id} className="card card-flat" style={{ padding: 16 }}>
                  <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                    <span className="tiny mono muted">Q{skillIndex + 1}.{itemIndex + 1}</span>
                    <span className="tiny muted">difficulty {item.difficulty}/5</span>
                  </div>
                  <p style={{ margin: "0 0 12px", lineHeight: 1.5 }}>{item.prompt}</p>
                  <div className="stack-sm">
                    {item.options.map((option, optionIndex) => (
                      <label key={optionIndex} className="row" style={{ gap: 10, alignItems: "flex-start", cursor: "pointer" }}>
                        <input type="radio" name={`item:${item.id}`} value={optionIndex} required={itemIndex === 0} style={{ marginTop: 4 }} />
                        <span className="small" style={{ lineHeight: 1.5 }}>{option}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}

        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <SubmitButton pendingLabel="Scoring answers & analysing gaps…">Submit answers &amp; analyse gaps →</SubmitButton>
          <span className="small muted">Your score updates the gap analysis immediately.</span>
        </div>
      </form>
    </Shell>
  );
}
