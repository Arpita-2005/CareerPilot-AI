import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, matchProjects } from "@/lib/engine";
import { getNotes } from "@/lib/ai";
import { ExplainNotesButton, NoteBlock } from "@/components/ai-notes";
import { setProjectStatusAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  suggested: "Not started",
  planned: "Plan it",
  building: "Building",
  built: "Shipped",
};

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roleId = profile?.target_role_id;
  const { error } = await searchParams;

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
        lead="Each brief is scored on how much of your shortfall it turns into evidence an interviewer can check."
      />

      {error === "evidence" ? (
        <Card className="card-flat" style={{ marginBottom: 16, borderColor: "var(--bad)" }}>
          <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
            <strong>Shipped needs proof. </strong>
            Add a working GitHub or demo link and one line on what you built. That is what counts as project evidence — a status
            click alone does not raise your readiness score.
          </p>
        </Card>
      ) : null}

      <div className="stack">
        {matches.map((project) => (
          <Card key={project.id}>
            <div className="spread" style={{ gap: 18, flexWrap: "wrap", alignItems: "flex-start" }}>
              <div style={{ maxWidth: 640 }}>
                <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
                  <h2 style={{ margin: 0, fontSize: "1.08rem" }}>{project.title}</h2>
                  <Badge tone={project.status === "built" ? "good" : project.status === "building" ? "warn" : ""}>
                    {STATUS_LABEL[project.status] ?? "Not started"}
                  </Badge>
                  <Badge>Level {project.level}</Badge>
                  <Badge>~{project.est_hours} hrs</Badge>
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

                {project.fallback ? (
                  <p className="tiny muted" style={{ margin: "0 0 10px", lineHeight: 1.55 }}>
                    <strong style={{ color: "var(--ink)" }}>Missing prerequisites? </strong>
                    {project.fallback}
                  </p>
                ) : null}

                <details>
                  <summary className="small" style={{ cursor: "pointer", color: "var(--accent)" }}>
                    Starter checklist, deliverables &amp; how it is judged
                  </summary>
                  {project.checklist.length > 0 ? (
                    <ol className="small muted" style={{ margin: "10px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
                      {project.checklist.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  ) : null}
                  <ul className="list-reset small muted" style={{ marginTop: 10, lineHeight: 1.6 }}>
                    {project.deliverables.map((item) => (
                      <li key={item}>• {item}</li>
                    ))}
                  </ul>
                  <p className="tiny muted" style={{ marginTop: 8 }}>Rubric: {project.rubric.join(" · ")}</p>
                  {project.judging ? <p className="tiny muted" style={{ marginTop: 4 }}>Judged by: {project.judging}</p> : null}
                  <p className="tiny muted" style={{ marginTop: 4 }}>Portfolio blurb: {project.portfolio_blurb}</p>
                </details>
              </div>

              <div style={{ minWidth: 230, flex: "0 0 auto" }}>
                <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Gap impact</div>
                <div className="kpi" style={{ margin: "6px 0 8px" }}>{project.closes.length > 0 ? "High" : "Medium"}</div>
                <Meter value={Math.min(100, project.score * 10)} good={project.closes.length > 0} />
                <div className="tiny muted" style={{ margin: "8px 0 12px" }}>
                  {project.closes.length} of your gaps · ~{project.est_hours} hours to ship
                </div>

                <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  {(["planned", "building"] as const).map((status) => (
                    <form key={status} action={setProjectStatusAction}>
                      <input type="hidden" name="projectId" value={project.id} />
                      <input type="hidden" name="status" value={status} />
                      <SubmitButton
                        className={`btn btn-sm ${project.status === status ? "btn-primary" : "btn-ghost"}`}
                        pendingLabel="Saving…"
                      >
                        {STATUS_LABEL[status]}
                      </SubmitButton>
                    </form>
                  ))}
                </div>

                {project.status === "built" && project.evidence_url ? (
                  <div style={{ marginTop: 12 }}>
                    <Badge tone="good">Shipped with evidence</Badge>
                    <p className="tiny" style={{ margin: "8px 0 0", lineHeight: 1.55 }}>
                      <a href={project.evidence_url} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                        {project.evidence_url.replace(/^https?:\/\//, "").slice(0, 40)}
                      </a>
                    </p>
                    {project.reflection ? <p className="tiny muted" style={{ margin: "4px 0 0" }}>{project.reflection}</p> : null}
                  </div>
                ) : (
                  <details style={{ marginTop: 12 }}>
                    <summary className="small" style={{ cursor: "pointer", color: "var(--accent)" }}>
                      Mark as Shipped
                    </summary>
                    <form action={setProjectStatusAction} className="stack" style={{ marginTop: 10 }}>
                      <input type="hidden" name="projectId" value={project.id} />
                      <input type="hidden" name="status" value="built" />
                      <label className="tiny muted" htmlFor={`url-${project.id}`}>GitHub or demo URL</label>
                      <input
                        id={`url-${project.id}`}
                        className="input"
                        type="url"
                        name="evidenceUrl"
                        required
                        placeholder="https://github.com/you/project"
                      />
                      <label className="tiny muted" htmlFor={`note-${project.id}`}>One line: what did you build?</label>
                      <input
                        id={`note-${project.id}`}
                        className="input"
                        type="text"
                        name="reflection"
                        required
                        minLength={10}
                        placeholder="Built a task API with per-user auth and deployed it"
                      />
                      <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Saving…">
                        Submit evidence
                      </SubmitButton>
                    </form>
                  </details>
                )}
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
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
          Only a project marked <strong>Shipped</strong> with a working link and reflection counts toward the 15% project-evidence
          part of your readiness score. Plan it and Building add no score — they are intentions, not evidence.
        </p>
      </Card>
    </Shell>
  );
}
