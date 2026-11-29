import Link from "next/link";
import { Shell, PageHead, Card, Badge, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { all, one } from "@/lib/db";
import { displayName, getProfile, getRoadmap, readinessFor } from "@/lib/engine";
import { PrintButton } from "@/components/print-button";

export const dynamic = "force-dynamic";

const PRINT_CSS = `@media print {
  .topbar, .mobilenav, .no-print, .navlinks { display: none !important; }
  body { background: #ffffff !important; color: #111111 !important; }
  .card { border-color: #cccccc !important; box-shadow: none !important; break-inside: avoid; }
  .muted, .tiny { color: #444444 !important; }
  a { color: #111111 !important; text-decoration: none !important; }
}`;

export default async function ExportPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const roadmap = await getRoadmap(user.id);
  const roleId = profile?.target_role_id ?? null;
  const role = roleId ? await one<{ title: string }>("SELECT title FROM career_roles WHERE id = ?", [roleId]) : undefined;
  const readiness = roleId ? await readinessFor(user.id, roleId) : null;
  const scored = readiness ? readiness.parts.filter((part) => part.scored) : [];
  const score = scored.reduce((sum, part) => sum + part.points, 0);
  const shipped = await all<{ title: string; evidence_url: string; reflection: string }>(
    `SELECT p.title, r.evidence_url, r.reflection
     FROM project_recs r JOIN projects p ON p.id = r.project_id
     WHERE r.user_id = ? AND r.status = 'shipped'
     ORDER BY r.shipped_at DESC`,
    [user.id],
  );
  const doneTasks = roadmap ? roadmap.phases.flatMap((phase) => phase.tasks).filter((task) => task.status === "done").length : 0;

  return (
    <Shell user={user} active="/export">
      <style>{PRINT_CSS}</style>
      <PageHead
        eyebrow="Portable output"
        title="My readiness passport"
        lead="A one-page summary you can print, save as PDF and attach to an internship application or share with a mentor."
        actions={<PrintButton />}
      />

      <Card style={{ marginBottom: 16 }}>
        <div className="spread" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div>
            <p className="tiny mono muted" style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.12em" }}>
              Career development record
            </p>
            <h2 style={{ margin: "4px 0 2px", fontSize: "1.35rem" }}>{displayName(profile?.full_name, user.name)}</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Target role: {role?.title ?? "not chosen yet"} · Generated {new Date().toLocaleDateString()}
            </p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p className="tiny mono muted" style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.12em" }}>
              Readiness
            </p>
            <p style={{ margin: 0, fontSize: "2rem", fontWeight: 700, lineHeight: 1.1 }}>{score}%</p>
            <p className="tiny muted" style={{ margin: 0 }}>
              rules-engine score
            </p>
          </div>
        </div>

        {scored.length > 0 ? (
          <div className="stack-sm" style={{ marginTop: 14 }}>
            {scored.map((part) => (
              <div key={part.key} className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                <span className="small">
                  {part.label} <span className="tiny muted">({Math.round(part.weight * 100)}% weight)</span>
                </span>
                <span className="small mono">{part.value}% → {part.points} pts</span>
              </div>
            ))}
          </div>
        ) : null}
        <p className="tiny muted" style={{ margin: "12px 0 0", lineHeight: 1.5 }}>
          Readiness = 55% relevant skill coverage + 30% demonstrated proficiency + 15% shipped project evidence. Ticking a task
          never changes this number; passing a quiz or shipping a project with a link does.
        </p>
      </Card>

      {roadmap ? (
        <Card style={{ marginBottom: 16 }}>
          <div className="spread" style={{ marginBottom: 10, gap: 10, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1rem" }}>Learning roadmap</h2>
            <span className="tiny muted">
              {roadmap.totals.done}/{roadmap.totals.tasks} tasks · {roadmap.totals.hoursDone}h of {roadmap.totals.hours}h ·{" "}
              {roadmap.weekly_hours}h/week
            </span>
          </div>
          {roadmap.phases.map((phase) => (
            <div key={phase.id} style={{ marginBottom: 12 }}>
              <p className="small" style={{ margin: "0 0 4px", fontWeight: 600 }}>
                Phase {phase.idx + 1} · {phase.title}{" "}
                <span className="tiny muted">
                  (weeks {phase.week_start}–{phase.week_end})
                </span>
              </p>
              <ul className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {phase.tasks.map((task) => (
                  <li key={task.id}>
                    {task.status === "done" ? "✓ " : "○ "}
                    {task.title} <span className="tiny">({task.est_hours}h)</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="tiny muted" style={{ margin: 0 }}>
            {doneTasks} task{doneTasks === 1 ? "" : "s"} completed with a recorded date. Plan momentum only — it does not raise
            readiness on its own.
          </p>
        </Card>
      ) : (
        <Card style={{ marginBottom: 16 }}>
          <Empty title="No roadmap yet" body="Pick a target role, run the gap analysis and generate a roadmap to include it here." />
        </Card>
      )}

      <Card style={{ marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 8px", fontSize: "1rem" }}>Project evidence</h2>
        {shipped.length > 0 ? (
          <div className="stack-sm">
            {shipped.map((project) => (
              <div key={project.title} className="card card-flat" style={{ padding: 12 }}>
                <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                  <Badge tone="good">Shipped</Badge>
                  <strong style={{ fontSize: "0.92rem" }}>{project.title}</strong>
                </div>
                {project.reflection ? (
                  <p className="small muted" style={{ margin: "0 0 4px" }}>
                    {project.reflection}
                  </p>
                ) : null}
                <a className="tiny" href={project.evidence_url} target="_blank" rel="noreferrer" style={{ color: "var(--accent)" }}>
                  {project.evidence_url}
                </a>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            No shipped projects yet. Mark a project Shipped with a GitHub or live demo link and it appears here — and adds to your
            15% evidence score.
          </p>
        )}
      </Card>

      <div className="row no-print" style={{ gap: 10, flexWrap: "wrap" }}>
        <PrintButton label="Download as PDF" />
        <Link href="/dashboard" className="btn btn-sm">
          Back to dashboard
        </Link>
      </div>
    </Shell>
  );
}
