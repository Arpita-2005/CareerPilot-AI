import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty, StepDots, AiTag } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, impactLabel, latestGap, learnedSkillIds, levelWord, readinessFor, resourcesForSkill } from "@/lib/engine";
import { analyzeGapAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";
import { ReadinessCard } from "@/components/readiness";

export const dynamic = "force-dynamic";

export default async function GapPage({ searchParams }: { searchParams: Promise<{ assessed?: string }> }) {
  const user = await requireUser();
  const { assessed } = await searchParams;
  const profile = await getProfile(user.id);
  const gap = await latestGap(user.id);

  if (!profile?.target_role_id) {
    return (
      <Shell user={user} active="/gap">
        <PageHead eyebrow="Step 4 of 4" title="Skill gap analysis" lead="What separates you from your target role." />
        <Empty
          title="Choose a target role"
          body="Gap analysis measures you against one role's requirements, so it needs a target."
          cta={<Link href="/explore" className="btn btn-primary">Explore career paths →</Link>}
        />
      </Shell>
    );
  }

  if (!gap) {
    return (
      <Shell user={user} active="/gap">
        <PageHead eyebrow="Step 4 of 4" title="Skill gap analysis" lead="What separates you from your target role." />
        <Empty
          title="No analysis yet"
          body="We compare your scored and self-rated skills with every requirement of your target role, then rank the shortfall by prerequisite order and importance."
          cta={
            <form action={analyzeGapAction}>
              <SubmitButton pendingLabel="Analysing your gaps…">Analyse my gaps →</SubmitButton>
            </form>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/gap">
      <PageHead
        eyebrow="Step 4 of 4"
        title={`Gap analysis · ${gap.role.title}`}
        lead="Ranked by what actually blocks you: prerequisites first, then role importance."
      />

      <StepDots steps={["Profile", "Discover", "Assess", "Roadmap"]} current={3} />

      {assessed ? (
        <Card className="card-flat" style={{ marginTop: 16, borderColor: "rgba(52,211,153,0.35)" }}>
          <span className="small" style={{ color: "var(--good)" }}>
            Assessment recorded. Your scores now replace self-ratings for those skills.
          </span>
        </Card>
      ) : null}

      <Card className="panel-hero" style={{ marginTop: 16 }}>
        <div className="spread" style={{ gap: 22, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div>
            <div className="row" style={{ gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
              <AiTag generatedBy={gap.generated_by} />
              <Badge tone="rules">scores computed by rules engine</Badge>
            </div>
            <p className="lead" style={{ margin: "0 0 8px", maxWidth: 620 }}>{gap.narrative}</p>
            <p className="tiny muted" style={{ margin: 0 }}>
              Based on {gap.existing.length} satisfied requirements and {gap.gaps.length} gaps · updated{" "}
              {new Date(gap.created_at).toLocaleString()}
            </p>
          </div>
          <div style={{ minWidth: 210 }}>
            <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Role readiness</div>
            <div className="kpi" style={{ margin: "6px 0 8px" }}>{gap.readiness}%</div>
            <Meter value={gap.readiness} good={gap.readiness >= 65} />
            <div className="tiny muted" style={{ marginTop: 8 }}>Skill coverage {gap.coverage}%</div>
          </div>
        </div>
      </Card>

      {profile?.target_role_id ? (
        <div style={{ marginTop: 16 }}>
          <ReadinessCard breakdown={await readinessFor(user.id, profile.target_role_id)} roleTitle={gap.role.title} />
        </div>
      ) : null}

      <div className="grid-2" style={{ margin: "16px 0" }}>
        <Card>
          <div className="label">The gap, in one sentence</div>
          <p style={{ margin: "8px 0 0", lineHeight: 1.55 }}>{gap.identified_gap}</p>
        </Card>
        <Card>
          <div className="label">Do this next</div>
          <p style={{ margin: "8px 0 0", lineHeight: 1.55 }}>{gap.next_step}</p>
        </Card>
      </div>

      <Card>
        <h2 style={{ margin: "0 0 4px", fontSize: "1.05rem" }}>Your gaps, prioritised</h2>
        <p className="small muted" style={{ margin: "0 0 16px" }}>
          Priority 1 blocks the most other skills. Required level comes from the role definition.
        </p>
        <div className="stack">
          {(await Promise.all(gap.gaps.map(async (item) => {
            const resources = await resourcesForSkill(item.skill_id);
            const impact = impactLabel(item.priority);
            // Studied but not yet proven: a ticked task must not read as a closed gap.
            const learned = (await learnedSkillIds(user.id)).has(item.skill_id);
            return (
              <div key={item.skill_id} className="card card-flat" style={{ padding: 16 }}>
                <div className="spread" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
                  <div style={{ maxWidth: 560 }}>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                      <strong style={{ fontSize: "0.98rem" }}>{item.name}</strong>
                      <span title={`Impact ${impact}: how important this skill is for the role, multiplied by how far below the required level you are (score ${item.priority}).`}>
                        <Badge tone={impact === "High" ? "bad" : impact === "Medium" ? "warn" : ""}>{impact} impact</Badge>
                      </span>
                      {item.is_core ? <Badge>core</Badge> : null}
                      {learned ? (
                        <Link
                          href={`/assessment/${item.skill_id}?mode=verify`}
                          className="badge badge-warn"
                          style={{ textDecoration: "none" }}
                          title="Take a 3-question check to prove this skill and update your readiness score."
                        >
                          Verify with a quick quiz →
                        </Link>
                      ) : null}
                    </div>
                    <div className="tiny muted">
                      {item.category} · importance {item.importance}/5 · you are at {levelWord(item.effective_level)}, role needs{" "}
                      {levelWord(item.required_level)}
                    </div>
                    {resources.length > 0 ? (
                      <div className="row" style={{ gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                        {resources.slice(0, 2).map((resource) => (
                          <a
                            key={resource.url}
                            className="small"
                            href={resource.url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "var(--accent)" }}
                          >
                            {resource.title} ↗
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div style={{ minWidth: 160, flex: "0 0 auto" }}>
                    <Meter value={(item.effective_level / 5) * 100} good={false} />
                    <div className="tiny muted" style={{ marginTop: 6, textAlign: "right" }}>
                      {learned
                        ? `learned · ${levelWord(item.required_level)} not yet verified`
                        : `${levelWord(item.effective_level)} → needs ${levelWord(item.required_level)}`}
                    </div>
                  </div>
                </div>
              </div>
            );
          })))}
          {gap.gaps.length === 0 ? (
            <p className="small" style={{ margin: 0, color: "var(--good)" }}>
              No gaps found — every requirement for this role is already met at the required level.
            </p>
          ) : null}
        </div>
      </Card>

      {gap.existing.length > 0 ? (
        <Card className="card-flat" style={{ marginTop: 16 }}>
          <h2 style={{ margin: "0 0 10px", fontSize: "1rem" }}>Already meeting the bar</h2>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {gap.existing.map((item) => (
              <span key={item.skill_id} className="badge badge-good">
                {item.name} · {levelWord(item.effective_level)}
              </span>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="row" style={{ gap: 12, marginTop: 18, flexWrap: "wrap" }}>
        <Link href="/roadmap" className="btn btn-primary">Build my roadmap →</Link>
        <form action={analyzeGapAction}>
          <SubmitButton className="btn btn-ghost" pendingLabel="Re-running analysis…">
            Re-run analysis
          </SubmitButton>
        </form>
        <Link href="/assessment" className="btn btn-ghost">Improve a score</Link>
      </div>
    </Shell>
  );
}
