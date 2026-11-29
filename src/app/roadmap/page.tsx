import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty, AiTag, StepDots } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, getRoadmap, latestRevision } from "@/lib/engine";
import { latestCheckin } from "@/lib/engagement";
import { getNotes } from "@/lib/ai";
import { ExplainNotesButton, NoteBlock } from "@/components/ai-notes";
import { generateRoadmapAction, replanAction, toggleTaskAction } from "@/lib/actions";
import { weeklyCheckinAction } from "@/lib/engagement-actions";
import { SubmitButton, TaskToggle } from "@/components/submit";

export const dynamic = "force-dynamic";

export default async function RoadmapPage({
  searchParams,
}: {
  searchParams: Promise<{ replanned?: string; checkin?: string; added?: string }>;
}) {
  const user = await requireUser();
  const { replanned, checkin: checkinFlag, added } = await searchParams;
  const profile = await getProfile(user.id);
  const roadmap = await getRoadmap(user.id);

  if (!roadmap) {
    return (
      <Shell user={user} active="/roadmap">
        <PageHead eyebrow="Your plan" title="Personalised roadmap" lead="Sequenced around your real weekly hours." />
        <Empty
          title="No roadmap yet"
          body={
            profile?.target_role_id
              ? "We build phases from your gap list, respect prerequisite order, and fit the work into the hours you said you have."
              : "Pick a target role and run a gap analysis first — the roadmap is generated from that shortfall."
          }
          cta={
            profile?.target_role_id ? (
              <form action={generateRoadmapAction}>
                <SubmitButton pendingLabel="Building your roadmap…">Generate my roadmap →</SubmitButton>
              </form>
            ) : (
              <Link href="/explore" className="btn btn-primary">Explore career paths →</Link>
            )
          }
        />
      </Shell>
    );
  }

  const revision = await latestRevision(roadmap.id);
  const checkin = await latestCheckin(user.id);
  const notes = await getNotes(user.id, "task");
  const pct = roadmap.totals.tasks > 0 ? Math.round((roadmap.totals.done / roadmap.totals.tasks) * 100) : 0;
  const capacityHours = roadmap.weekly_hours * roadmap.timeline_weeks;
  const overBy = Math.max(0, roadmap.totals.hours - capacityHours);
  const neededWeeks = Math.max(1, Math.ceil(roadmap.totals.hours / Math.max(1, roadmap.weekly_hours)));

  return (
    <Shell user={user} active="/roadmap">
      <PageHead
        eyebrow={`Version ${roadmap.version} · ${roadmap.role.title}`}
        title="Your roadmap"
        lead="Tick tasks as you finish them. If life changes, re-plan instead of abandoning the goal."
      />

      {replanned && revision ? (
        <Card style={{ marginBottom: 16, borderColor: "rgba(124,140,255,0.4)" }}>
          <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <Badge tone="ai">Re-planned</Badge>
            <span className="small muted">{revision.reason}</span>
          </div>
          <ul className="list-reset small stack-sm">
            {revision.summary.slice(0, 4).map((line) => (
              <li key={line}>• {line}</li>
            ))}
          </ul>
          {revision.added.length > 0 ? (
            <p className="small diff-add" style={{ margin: "8px 0 0" }}>+ added: {revision.added.slice(0, 4).join(", ")}</p>
          ) : null}
          {revision.removed.length > 0 ? (
            <p className="small diff-remove" style={{ margin: "4px 0 0" }}>− removed: {revision.removed.slice(0, 4).join(", ")}</p>
          ) : null}
        </Card>
      ) : null}

      {added ? (
        <Card className="card-flat" style={{ marginBottom: 16, borderColor: "rgba(74,222,128,0.4)" }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Badge tone="good">Added</Badge>
            <span className="small muted">The coach&apos;s suggestion is now a tracked task in your current phase.</span>
          </div>
        </Card>
      ) : null}

      {checkin ? (
        <Card style={{ marginBottom: 16, borderColor: "rgba(124,140,255,0.4)" }}>
          <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <Badge tone="ai">Weekly check-in</Badge>
            <span className="tiny muted">{new Date(checkin.created_at).toLocaleDateString()}</span>
            {checkinFlag ? <span className="tiny muted">just now</span> : null}
          </div>
          <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>{checkin.summary}</p>
          {checkin.finished || checkin.blocked ? (
            <p className="small muted" style={{ margin: "8px 0 0", textTransform: "none", letterSpacing: 0 }}>
              You reported: {checkin.finished || "nothing finished"}
              {checkin.blocked ? ` · blocked by ${checkin.blocked}` : ""}
            </p>
          ) : null}
        </Card>
      ) : null}

      <StepDots steps={["Profile", "Discover", "Assess", "Roadmap"]} current={3} />

      <Card className="panel-hero">
        <div className="spread" style={{ gap: 20, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ maxWidth: 600 }}>
            <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
              <AiTag generatedBy={roadmap.generated_by} />
              <Badge>{roadmap.weekly_hours} h/week</Badge>
              <Badge>{roadmap.timeline_weeks} weeks</Badge>
            </div>
            <p className="lead" style={{ margin: 0 }}>{roadmap.rationale}</p>
          </div>
          <div style={{ minWidth: 200 }}>
            <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>Progress</div>
            <div className="kpi" style={{ margin: "6px 0 8px" }}>{pct}%</div>
            <Meter value={pct} good={pct >= 50} />
            <div className="tiny muted" style={{ marginTop: 8 }}>
              {roadmap.totals.done}/{roadmap.totals.tasks} tasks · {roadmap.totals.hoursDone}/{roadmap.totals.hours} hours
            </div>
          </div>
        </div>
      </Card>

      <Card className="card-flat" style={{ margin: "16px 0" }}>
        <h2 style={{ margin: "0 0 4px", fontSize: "1rem" }}>Changed your availability?</h2>
        <p className="small muted" style={{ margin: "0 0 12px" }}>
          Re-planning keeps completed work and rescales the remaining phases to your new hours.
        </p>
        <form action={replanAction} className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div className="field" style={{ margin: 0 }}>
            <label className="label" htmlFor="weekly_hours">Hours / week</label>
            <input className="input" id="weekly_hours" name="weekly_hours" type="number" min={2} max={40} defaultValue={roadmap.weekly_hours} style={{ width: 120 }} />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label className="label" htmlFor="timeline_weeks">Weeks</label>
            <input className="input" id="timeline_weeks" name="timeline_weeks" type="number" min={4} max={40} defaultValue={roadmap.timeline_weeks} style={{ width: 120 }} />
          </div>
          <div className="field" style={{ margin: 0, flex: "1 1 240px" }}>
            <label className="label" htmlFor="reason">Why are you re-planning?</label>
            <input className="input" id="reason" name="reason" placeholder="Exams for three weeks" />
          </div>
          <SubmitButton className="btn btn-ghost" pendingLabel="Re-planning…">
            Re-plan
          </SubmitButton>
        </form>
      </Card>

      <div id="checkin">
        <Card className="card-flat" style={{ margin: "0 0 16px" }}>
          <div className="row" style={{ gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
            <h2 style={{ margin: 0, fontSize: "1rem" }}>Weekly check-in</h2>
            <Badge tone="ai">2 minutes</Badge>
          </div>
          <p className="small muted" style={{ margin: "0 0 12px" }}>
            Three questions. Your plan re-scales around the hours you really have next week, and the AI explains what changed.
          </p>
          <form action={weeklyCheckinAction} className="stack-sm">
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="finished">
                What did you finish?
              </label>
              <input
                className="input"
                id="finished"
                name="finished"
                maxLength={500}
                placeholder="Finished the Python basics tasks and two quiz checks"
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label className="label" htmlFor="blocked">
                What blocked you?
              </label>
              <input className="input" id="blocked" name="blocked" maxLength={500} placeholder="Exams for three weeks" />
            </div>
            <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
              <div className="field" style={{ margin: 0 }}>
                <label className="label" htmlFor="hours_next">
                  Hours available next week
                </label>
                <input
                  className="input"
                  id="hours_next"
                  name="hours_next"
                  type="number"
                  min={2}
                  max={40}
                  defaultValue={roadmap.weekly_hours}
                  style={{ width: 140 }}
                />
              </div>
              <SubmitButton className="btn btn-primary" pendingLabel="Saving check-in…">
                Submit check-in →
              </SubmitButton>
            </div>
          </form>
        </Card>
      </div>

      {overBy > 0 ? (
        <Card className="card-flat" style={{ marginBottom: 16, borderColor: "rgba(251,191,36,0.45)" }}>
          <div className="row" style={{ gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
            <Badge tone="warn">Timeline too tight</Badge>
            <strong style={{ fontSize: "0.95rem" }}>
              This needs about {neededWeeks} weeks at {roadmap.weekly_hours} h/week
            </strong>
          </div>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.55 }}>
            The plan totals {roadmap.totals.hours} hours, but {roadmap.weekly_hours} h/week × {roadmap.timeline_weeks} weeks is{" "}
            {capacityHours} hours — {overBy} hours short. Extend the timeline or raise your weekly hours. Nothing you have already
            finished is lost.
          </p>
          <form action={replanAction} className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input type="hidden" name="weekly_hours" value={roadmap.weekly_hours} />
            <input type="hidden" name="timeline_weeks" value={neededWeeks} />
            <input type="hidden" name="reason" value="Extend the timeline so the plan fits the hours I really have" />
            <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Extending…">
              Extend to {neededWeeks} weeks →
            </SubmitButton>
            <span className="tiny muted">or lower the hours below and we will rescale instead</span>
          </form>
        </Card>
      ) : null}

      <div className="stack">
        {roadmap.phases.map((phase) => {
          const phaseDone = phase.tasks.filter((task) => task.status === "done").length;
          return (
            <Card key={phase.id}>
              <div className="spread" style={{ gap: 12, flexWrap: "wrap", marginBottom: 6 }}>
                <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                  <span className="badge badge-rules">Phase {phase.idx + 1}</span>
                  <h2 style={{ margin: 0, fontSize: "1.05rem" }}>{phase.title}</h2>
                </div>
                <span className="tiny muted">
                  weeks {phase.week_start}–{phase.week_end} · {phaseDone}/{phase.tasks.length} done
                </span>
              </div>
              <p className="small muted" style={{ margin: "0 0 12px" }}>{phase.objective}</p>

              <div className="stack-sm">
                {phase.tasks.map((task) => {
                  const done = task.status === "done";
                  return (
                    <form
                      key={task.id}
                      id={`task-${task.id}`}
                      action={toggleTaskAction}
                      className={`task ${done ? "task-done" : ""}`}
                    >
                      <input type="hidden" name="taskId" value={task.id} />
                      <TaskToggle done={done} />
                      <div style={{ flex: 1 }}>
                        <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                          <strong style={{ fontSize: "0.93rem", textDecoration: done ? "line-through" : "none" }}>{task.title}</strong>
                          <span className="tiny muted">{task.est_hours}h</span>
                        </div>
                        <p className="small muted" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>{task.description}</p>
                        <NoteBlock note={notes[task.id]} />
                        {task.resource_url ? (
                          <a
                            className="tiny"
                            href={task.resource_url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: "var(--accent)", display: "inline-block", marginTop: 6 }}
                          >
                            {task.resource_title || "Open resource"} ↗
                          </a>
                        ) : null}
                      </div>
                    </form>
                  );
                })}
              </div>

              {phase.milestone ? (
                <div className="card card-flat" style={{ marginTop: 12, padding: 14 }}>
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <Badge tone={phase.milestone.achieved_at ? "good" : "warn"}>
                      {phase.milestone.achieved_at ? "milestone reached" : "milestone"}
                    </Badge>
                    <strong style={{ fontSize: "0.92rem" }}>{phase.milestone.title}</strong>
                  </div>
                  <p className="small muted" style={{ margin: "6px 0 0" }}>{phase.milestone.criteria}</p>
                </div>
              ) : null}
            </Card>
          );
        })}
      </div>

      <div className="row" style={{ gap: 12, marginTop: 18, flexWrap: "wrap" }}>
        <Link href="/projects" className="btn btn-primary">Prove it with a project →</Link>
        <Link href="/coach" className="btn btn-ghost">Ask the coach</Link>
      </div>
    </Shell>
  );
}
