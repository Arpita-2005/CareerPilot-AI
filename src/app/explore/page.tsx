import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty, StepDots } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getInterests, getProfile, prettyInterest, rankRoles } from "@/lib/engine";
import { getNotes } from "@/lib/ai";
import { ExplainNotesButton, NoteBlock } from "@/components/ai-notes";
import { selectRoleAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const interests = await getInterests(user.id);
  const roles = await rankRoles(user.id);
  const notes = await getNotes(user.id, "role");
  const targetId = profile?.target_role_id ?? null;

  if (!profile?.onboarded) {
    return (
      <Shell user={user} active="/explore">
        <PageHead eyebrow="Step 2 of 4" title="Career discovery" lead="Ranked against your interests and current skills." />
        <Empty
          title="Complete your profile first"
          body="Discovery ranks roles against your interests, education and current skill levels — we need those before scoring anything."
          cta={<Link href="/onboarding" className="btn btn-primary">Complete profile →</Link>}
        />
      </Shell>
    );
  }

  return (
    <Shell user={user} active="/explore">
      <PageHead
        eyebrow="Step 2 of 4"
        title="Career discovery, ranked for you"
        lead={
          <>
            Fit combines your interest tags with how much of each role&apos;s skill set you already cover. Pick one to make it your
            target — you can change it any time and re-run the analysis.
          </>
        }
      />

      <StepDots steps={["Profile", "Discover", "Assess", "Roadmap"]} current={1} />

      <div className="row small muted" style={{ gap: 8, flexWrap: "wrap", margin: "14px 0 20px" }}>
        <span>Your interests:</span>
        {interests.length > 0 ? (
          interests.map((row) => <Badge key={row.interest}>{prettyInterest(row.interest)}</Badge>)
        ) : (
          <span className="badge badge-warn">No interests selected — add some in your profile for sharper ranking</span>
        )}
      </div>

      <ExplainNotesButton
        kind="role"
        label="Explain these matches with AI"
        hint="Ranks stay computed by the rules engine; the model only explains why each career fits you."
      />

      <div className="stack">
        {roles.map((role, index) => {
          const isTarget = role.id === targetId;
          return (
            <Card key={role.id} className={isTarget ? "" : "card-flat"}>
              <div className="spread" style={{ alignItems: "flex-start", gap: 18, flexWrap: "wrap" }}>
                <div style={{ maxWidth: 640 }}>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                    <span className="tiny mono muted">#{index + 1}</span>
                    <h2 style={{ margin: 0, fontSize: "1.1rem" }}>{role.title}</h2>
                    {isTarget ? <Badge tone="good">Your target</Badge> : null}
                    {role.matchedInterests.length > 0 ? <Badge tone="ai">Interest match</Badge> : null}
                  </div>
                  <p className="small muted" style={{ margin: "0 0 10px", lineHeight: 1.55 }}>{role.summary}</p>

                  <div className="row small" style={{ gap: 14, flexWrap: "wrap", marginBottom: 10 }}>
                    <span className="muted">Demand: <strong style={{ color: "var(--ink)" }}>{role.demand}</strong></span>
                    <span className="muted">Entry (indicative): <strong style={{ color: "var(--ink)" }}>{role.salary_band}</strong></span>
                    <span className="tiny muted"> · indicative campus/fresher range, updated Nov 2026 · varies by city and company</span>
                    <span className="muted">{role.skillsHave}/{role.skillsTotal} required skills started</span>
                  </div>

                  <ul className="list-reset small muted" style={{ lineHeight: 1.6 }}>
                    {role.reasons.slice(0, 3).map((reason) => (
                      <li key={reason}>• {reason}</li>
                    ))}
                  </ul>

                  <NoteBlock note={notes[role.id]} />

                  {role.coreGaps.length > 0 ? (
                    <p className="small" style={{ margin: "10px 0 0" }}>
                      <span className="muted">Core gaps: </span>
                      {role.coreGaps.slice(0, 4).join(", ")}
                    </p>
                  ) : (
                    <p className="small" style={{ margin: "10px 0 0", color: "var(--good)" }}>
                      No core skill gaps detected for this role.
                    </p>
                  )}
                </div>

                <div style={{ minWidth: 210, flex: "0 0 auto" }}>
                  <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Fit score</div>
                  <div style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1, margin: "4px 0 8px" }}>
                    {role.fit}
                    <span className="small muted" style={{ fontSize: 14 }}> /100</span>
                  </div>
                  <Meter value={role.fit} good={role.fit >= 65} />
                  <div className="tiny muted" style={{ margin: "8px 0 12px" }}>
                    Coverage {role.coverage}% · readiness {role.readiness}%
                  </div>
                  <form action={selectRoleAction}>
                    <input type="hidden" name="roleId" value={role.id} />
                    <SubmitButton
                      className={`btn btn-sm btn-wide ${isTarget ? "btn-ghost" : "btn-primary"}`}
                      pendingLabel="Setting target…"
                    >
                      {isTarget ? "Re-take assessment →" : "Make this my target →"}
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <Card className="card-flat">
          <h2 style={{ margin: "0 0 6px", fontSize: "1rem" }}>Campus placements and internships</h2>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
            On-campus season for final-year students runs August to December: pre-placement talks in July-August, online tests from
            August. Off-campus internships for 2nd and 3rd years usually open December to February. Aim to have two shipped projects
            and at least one verified skill stack ready before your campus season starts.
          </p>
        </Card>
        <Card className="card-flat">
          <h2 style={{ margin: "0 0 6px", fontSize: "1rem" }}>Service vs product companies</h2>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
            Service companies hire in volume on aptitude, core CS basics and communication. Product companies and startups test data
            structures, one language in depth and a project you can defend in detail. Build for both: keep fundamentals strong and
            keep one project deep enough to discuss for ten minutes.
          </p>
        </Card>
        <Card className="card-flat">
          <h2 style={{ margin: "0 0 6px", fontSize: "1rem" }}>ATS-friendly resume basics</h2>
          <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>One page, no tables, columns or photo.</li>
            <li>Standard headings: Education, Skills, Projects, Experience, Achievements.</li>
            <li>Mirror keywords from the job description you are applying to.</li>
            <li>Every project gets a link and one measurable result.</li>
          </ul>
        </Card>
        <Card className="card-flat">
          <h2 style={{ margin: "0 0 6px", fontSize: "1rem" }}>GATE or higher studies</h2>
          <p className="small muted" style={{ margin: "0 0 10px", lineHeight: 1.6 }}>
            If research, an M.Tech or a PSU role appeals to you, GATE is a parallel path: it rewards CS fundamentals — algorithms,
            operating systems, DBMS, networks and maths — much of which overlaps with this roadmap. Decide by your third year and
            keep the overlap working for you either way.
          </p>
          <Link href="/export" className="btn btn-ghost btn-sm">
            Download my readiness passport (PDF) →
          </Link>
        </Card>
      </div>

      <Card className="card-flat" style={{ marginTop: 18 }}>
        <div className="spread" style={{ gap: 12, flexWrap: "wrap" }}>
          <p className="small muted" style={{ margin: 0, maxWidth: 620 }}>
            Choosing a target role takes you straight to a short scored assessment for its most important skills.
          </p>
          <Link href={targetId ? "/assessment" : "/onboarding"} className="btn btn-ghost btn-sm">
            {targetId ? "Go to assessment" : "Finish profile"} →
          </Link>
        </div>
      </Card>
    </Shell>
  );
}
