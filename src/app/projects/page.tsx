import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, matchProjects } from "@/lib/engine";
import { getNotes } from "@/lib/ai";
import { ExplainNotesButton, NoteBlock } from "@/components/ai-notes";
import { setProjectStatusAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

const STATUSES: Array<{ value: string; label: string }> = [
  { value: "planned", label: "Plan it" },
  { value: "building", label: "Building" },
  { value: "built", label: "Shipped" },
];

export default async function ProjectsPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;

  if (!roleId) {
    return (
      <Shell user={user} active="/projects">
        <PageHead eyebrow="Portfolio" title="Projects that close your gaps" lead="Matched to the skills you are missing." />
        <Empty
          title="Pick a target role first"
          body="Project matching works from your gap list, so it needs a target role and a gap analysis."
          cta={<Link href="/explore" className="btn btn-primary">Explore career paths →</Link>}
        />
      </Shell>
    );
  }

  const matches = await matchProjects(user.id, roleId, 6);
  const notes = await getNotes(user.id, "project");

  return (
    <Shell user={user} active="/projects">
      <PageHead
        eyebrow="Portfolio"
        title="Projects that close your gaps"
        lead="Each brief is scored on how much of your shortfall it converts into evidence an interviewer can see."
      />

      <div className="stack">
        {matches.map((project) => (
          <Card key={project.id}>
            <div className="spread" style={{ gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
              <div style={{ maxWidth: 620 }}>
                <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  <h2 style={{ margin: 0, fontSize: "1.08rem" }}>{project.title}</h2>
                  <Badge tone={project.status === "built" ? "good" : project.status === "building" ? "warn" : ""}>
                    {project.status}
                  </Badge>
                  <Badge>level {project.level}</Badge>
                </div>
                <p className="small" style={{ margin: "0 0 10px", lineHeight: 1.55 }}>{project.brief}</p>
                <p className="small muted" style={{ margin: "0 0 10px", lineHeight: 1.55 }}>
                  <strong style={{ color: "var(--ink)" }}>Why this one: </strong>
                  {project.rationale}
                </p>

                <NoteBlock note={notes[project.id]} />

                {project.closes.length > 0 ? (
                  <div className="row" style={{ gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                    <span className="tiny muted">Closes:</span>
                    {project.closes.map((skill) => (
                      <span key={skill} className="badge badge-warn">{skill}</span>
                    ))}
                  </div>
                ) : null}

                <details>
                  <summary className="small" style={{ cursor: "pointer", color: "var(--accent)" }}>
                    Deliverables &amp; how it is judged
                  </summary>
                  <ul className="list-reset small muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
                    {project.deliverables.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                  <p className="tiny muted" style={{ marginTop: 8 }}>Rubric: {project.rubric.join(" · ")}</p>
                  <p className="tiny muted" style={{ marginTop: 4 }}>Portfolio blurb: {project.portfolio_blurb}</p>
                </details>
              </div>

              <div style={{ minWidth: 200, flex: "0 0 auto" }}>
                <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Gap impact</div>
                <div className="kpi" style={{ margin: "6px 0 8px" }}>{project.score}</div>
                <Meter value={project.score} good={project.score >= 60} />
                <div className="tiny muted" style={{ margin: "8px 0 12px" }}>~{project.est_hours} hours to ship</div>
                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  {STATUSES.map((status) => (
                    <form key={status.value} action={setProjectStatusAction}>
                      <input type="hidden" name="projectId" value={project.id} />
                      <input type="hidden" name="status" value={status.value} />
                      <SubmitButton
                        className={`btn btn-sm ${project.status === status.value ? "btn-primary" : "btn-ghost"}`}
                        pendingLabel="Saving…"
                      >
                        {status.label}
                      </SubmitButton>
                    </form>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        ))}
        {matches.length === 0 ? (
          <Empty
            title="No project matches yet"
            body="Add a few skills or run a gap analysis so we can match projects against what you actually need to prove."
            cta={<Link href="/gap" className="btn btn-primary">Open gap analysis →</Link>}
          />
        ) : null}
      </div>

      <ExplainNotesButton
        kind="project"
        roleId={roleId}
        label="Explain these projects with AI"
        hint="Gap impact stays computed; the model explains how each project proves the gap is closed."
      />

      <Card className="card-flat" style={{ marginTop: 18 }}>
        <p className="small muted" style={{ margin: 0 }}>
          Marking a project <strong>Shipped</strong> adds it to your career passport — the shareable summary of what you have
          demonstrated, not just what you claim.
        </p>
      </Card>
    </Shell>
  );
}
