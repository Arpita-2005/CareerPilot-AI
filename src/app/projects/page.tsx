import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty, AiTag } from "@/components/ui";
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
        <PageHead title="Projects" lead="Build work that proves the skills you are missing." />
        <Empty
          title="Pick a career goal first"
          body="Projects are matched to the skills you still need, so we need your goal and skill check first."
          cta={
            <Link href="/explore" className="btn btn-primary">
              Choose a career
            </Link>
          }
        />
      </Shell>
    );
  }

  const matches = await matchProjects(user.id, roleId, 6);
  const notes = await getNotes(user.id, "project");

  return (
    <Shell user={user} active="/projects">
      <PageHead
        title="Projects"
        lead="Each project closes a specific gap and gives you something to show."
        actions={
          <ExplainNotesButton
            kind="project"
            roleId={roleId}
            label="Explain with AI"
            hint="The ranking is calculated; the model explains how each project proves the gap is closed."
          />
        }
      />

      {error === "evidence" ? (
        <div className="banner banner-warn" style={{ marginBottom: 16 }} role="alert">
          <span className="small" style={{ flex: "1 1 240px" }}>
            To mark a project as shipped, add a working GitHub or demo link and one line about what you built.
          </span>
        </div>
      ) : null}

      {matches.length === 0 ? (
        <Empty
          title="No project matches yet"
          body="Check a few skills first so we can match projects to what you actually need to prove."
          cta={
            <Link href="/assessment" className="btn btn-primary">
              Check my skills
            </Link>
          }
        />
      ) : (
        <div className="proj-grid">
          {matches.map((project) => {
            const shipped = project.status === "built" && Boolean(project.evidence_url);
            return (
              <Card key={project.id} className="proj-card">
                <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                  <Badge tone={shipped ? "good" : project.status === "building" ? "warn" : ""}>
                    {shipped ? "Shipped" : STATUS_LABEL[project.status] ?? "Not started"}
                  </Badge>
                  <Badge>Level {project.level}</Badge>
                  <Badge>~{project.est_hours} hrs</Badge>
                </div>

                <h2 style={{ fontSize: 20, margin: "0 0 8px" }}>{project.title}</h2>
                <p className="small muted" style={{ margin: "0 0 12px" }}>
                  {project.brief}
                </p>

                {project.closes.length > 0 ? (
                  <p className="small" style={{ margin: "0 0 12px" }}>
                    <span className="muted">Closes: </span>
                    {project.closes.join(", ")}
                  </p>
                ) : null}

                <NoteBlock note={notes[project.id]} />

                {shipped ? (
                  <div style={{ marginTop: 12 }}>
                    <a href={project.evidence_url!} target="_blank" rel="noreferrer" className="small">
                      {project.evidence_url!.replace(/^https?:\/\//, "").slice(0, 44)}
                    </a>
                    {project.reflection ? (
                      <p className="small muted" style={{ margin: "4px 0 0" }}>
                        {project.reflection}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <details className="drawer" style={{ marginTop: 14 }}>
                  <summary className="btn btn-ghost btn-sm">View details</summary>
                  <div className="drawer-body">
                    <p className="small" style={{ margin: "0 0 8px" }}>
                      <strong>Why this one: </strong>
                      {project.rationale}
                    </p>
                    {project.fallback ? (
                      <p className="small muted" style={{ margin: "0 0 10px" }}>
                        <strong style={{ color: "var(--ink)" }}>Missing prerequisites? </strong>
                        {project.fallback}
                      </p>
                    ) : null}
                    {project.checklist.length > 0 ? (
                      <>
                        <h3 className="small" style={{ margin: "12px 0 6px" }}>
                          Starter checklist
                        </h3>
                        <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
                          {project.checklist.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      </>
                    ) : null}
                    <h3 className="small" style={{ margin: "12px 0 6px" }}>
                      Deliverables
                    </h3>
                    <ul className="list-reset small muted" style={{ lineHeight: 1.6 }}>
                      {project.deliverables.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                    <p className="small muted" style={{ marginTop: 10 }}>
                      Judged on: {project.judging || project.rubric.join(" · ")}
                    </p>
                  </div>
                </details>

                <div className="proj-actions">
                  {!shipped ? (
                    <>
                      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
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

                      <details className="drawer" style={{ marginTop: 10 }}>
                        <summary className="btn btn-primary btn-sm">Mark as shipped</summary>
                        <form action={setProjectStatusAction} className="stack-sm" style={{ marginTop: 12 }}>
                          <input type="hidden" name="projectId" value={project.id} />
                          <input type="hidden" name="status" value="built" />
                          <label className="label" htmlFor={`url-${project.id}`}>
                            GitHub or demo link
                          </label>
                          <input
                            id={`url-${project.id}`}
                            className="input"
                            type="url"
                            name="evidenceUrl"
                            required
                            placeholder="https://github.com/you/project"
                          />
                          <label className="label" htmlFor={`note-${project.id}`}>
                            What did you build?
                          </label>
                          <input
                            id={`note-${project.id}`}
                            className="input"
                            type="text"
                            name="reflection"
                            required
                            minLength={10}
                            placeholder="A task API with per-user auth, deployed live"
                          />
                          <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Saving…">
                            Submit for review
                          </SubmitButton>
                        </form>
                      </details>
                    </>
                  ) : (
                    <p className="small muted" style={{ margin: 0 }}>
                      This one counts toward your evidence score.
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="small muted" style={{ marginTop: 20 }}>
        Only a shipped project with a working link counts toward your evidence score. Planning and building show effort, not proof.
      </p>
    </Shell>
  );
}
