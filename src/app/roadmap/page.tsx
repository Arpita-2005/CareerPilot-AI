import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Empty } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, getRoadmap, latestRevision } from "@/lib/engine";
import { latestCheckin } from "@/lib/engagement";
import { getNotes } from "@/lib/ai";
import { ExplainNotesButton, NoteBlock } from "@/components/ai-notes";
import { generateRoadmapAction, replanAction, toggleTaskAction } from "@/lib/actions";
import { SubmitButton, TaskToggle } from "@/components/submit";
import { ScheduleSheet } from "@/components/schedule-sheet";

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
        <PageHead title="My Plan" lead="A week-by-week plan built around the hours you really have." />
        <Empty
          title="No plan yet"
          body={
            profile?.target_role_id
              ? "We turn your skill gaps into phases, keep prerequisite order, and fit the work into your weekly hours."
              : "Choose a career goal first — the plan is built from the gap between you and that role."
          }
          cta={
            profile?.target_role_id ? (
              <form action={generateRoadmapAction}>
                <SubmitButton pendingLabel="Building your plan…">Build my plan</SubmitButton>
              </form>
            ) : (
              <Link href="/explore" className="btn btn-primary">
                See career options
              </Link>
            )
          }
        />
      </Shell>
    );
  }

  const [revision, checkin, notes] = await Promise.all([
    latestRevision(roadmap.id),
    latestCheckin(user.id),
    getNotes(user.id, "task"),
  ]);

  const pct = roadmap.totals.tasks > 0 ? Math.round((roadmap.totals.done / roadmap.totals.tasks) * 100) : 0;
  const capacityHours = roadmap.weekly_hours * roadmap.timeline_weeks;
  const overBy = Math.max(0, roadmap.totals.hours - capacityHours);
  const neededWeeks = Math.max(1, Math.ceil(roadmap.totals.hours / Math.max(1, roadmap.weekly_hours)));
  const currentPhase = roadmap.phases.find((phase) => phase.tasks.some((task) => task.status !== "done")) ?? roadmap.phases[0];

  return (
    <Shell user={user} active="/roadmap">
      <PageHead
        title="My Plan"
        lead={`${roadmap.role.title} · ${roadmap.weekly_hours} hours a week for ${roadmap.timeline_weeks} weeks.`}
        actions={
          <ScheduleSheet weeklyHours={roadmap.weekly_hours} timelineWeeks={roadmap.timeline_weeks} />
        }
      />

      {replanned && revision ? (
        <Card style={{ marginBottom: 16 }}>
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
            <p className="small diff-add" style={{ margin: "8px 0 0" }}>
              Added: {revision.added.slice(0, 4).join(", ")}
            </p>
          ) : null}
          {revision.removed.length > 0 ? (
            <p className="small diff-remove" style={{ margin: "4px 0 0" }}>
              Removed: {revision.removed.slice(0, 4).join(", ")}
            </p>
          ) : null}
        </Card>
      ) : null}

      {added ? (
        <Card className="card-flat" style={{ marginBottom: 16 }}>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Badge tone="good">Added</Badge>
            <span className="small muted">The coach&apos;s suggestion is now a tracked task in your current phase.</span>
          </div>
        </Card>
      ) : null}

      {checkin ? (
        <Card style={{ marginBottom: 16 }}>
          <div className="row" style={{ gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
            <Badge tone="ai">Weekly check-in</Badge>
            <span className="small muted">{new Date(checkin.created_at).toLocaleDateString()}</span>
            {checkinFlag ? <span className="small muted">just now</span> : null}
          </div>
          <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
            {checkin.summary}
          </p>
        </Card>
      ) : null}

      {overBy > 0 ? (
        <div className="banner banner-warn" style={{ marginBottom: 16 }}>
          <div style={{ flex: "1 1 320px" }}>
            <strong>
              This needs about {neededWeeks} weeks at {roadmap.weekly_hours} hours a week
            </strong>
            <p className="small muted" style={{ margin: "4px 0 0" }}>
              The plan totals {roadmap.totals.hours} hours, but {roadmap.weekly_hours} hours × {roadmap.timeline_weeks} weeks is{" "}
              {capacityHours}. Nothing you have finished is lost either way.
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <form action={replanAction}>
              <input type="hidden" name="weekly_hours" value={roadmap.weekly_hours} />
              <input type="hidden" name="timeline_weeks" value={neededWeeks} />
              <input type="hidden" name="reason" value="Extend the timeline so the plan fits the hours I really have" />
              <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Extending…">
                Extend to {neededWeeks} weeks
              </SubmitButton>
            </form>
            <ScheduleSheet
              weeklyHours={roadmap.weekly_hours}
              timelineWeeks={roadmap.timeline_weeks}
              label="Re-plan"
              className="btn btn-ghost btn-sm"
            />
          </div>
        </div>
      ) : null}

      <Card style={{ marginBottom: 20 }}>
        <div className="spread" style={{ gap: 16, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ flex: "1 1 260px" }}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
              <Badge>{roadmap.weekly_hours} hours a week</Badge>
              <Badge>{roadmap.timeline_weeks} weeks</Badge>
            </div>
            <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>
              {roadmap.rationale}
            </p>
          </div>
          <div style={{ minWidth: 190 }}>
            <div className="tile-label">Plan progress</div>
            <div className="tile-value" style={{ margin: "4px 0 8px" }}>
              {pct}%
            </div>
            <Meter value={pct} good={pct >= 50} />
            <div className="small muted" style={{ marginTop: 8 }}>
              {roadmap.totals.done} of {roadmap.totals.tasks} tasks · {roadmap.totals.hoursDone} of {roadmap.totals.hours} hours
            </div>
          </div>
        </div>
        <div className="divider" />
        <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
          <ExplainNotesButton kind="task" label="Explain my tasks" />
          <Link href="/projects" className="btn btn-ghost btn-sm">
            Prove it with a project
          </Link>
        </div>
      </Card>

      <div className="stepper">
        {roadmap.phases.map((phase) => {
          const done = phase.tasks.filter((task) => task.status === "done").length;
          const allDone = phase.tasks.length > 0 && done === phase.tasks.length;
          const isCurrent = phase.id === currentPhase?.id && !allDone;
          return (
            <details
              key={phase.id}
              className={`phase${isCurrent ? " phase-current" : ""}${allDone ? " phase-done" : ""}`}
              open={isCurrent}
            >
              <summary>
                <div className="phase-title">
                  <strong>{phase.title}</strong>
                  <span className="small muted">
                    Phase {phase.idx + 1} · weeks {phase.week_start}–{phase.week_end}
                  </span>
                </div>
                <span className="phase-meta small muted">
                  {done}/{phase.tasks.length}
                </span>
                <span className="phase-chevron" aria-hidden="true" />
              </summary>

              <div className="phase-body">
                <p className="small muted" style={{ margin: 0 }}>
                  {phase.objective}
                </p>

                {phase.tasks.map((task) => {
                  const taskDone = task.status === "done";
                  return (
                    <form
                      key={task.id}
                      id={`task-${task.id}`}
                      action={toggleTaskAction}
                      className={`task${taskDone ? " task-done" : ""}`}
                    >
                      <input type="hidden" name="taskId" value={task.id} />
                      <TaskToggle done={taskDone} />
                      <div className="task-main">
                        <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                          <span className="task-name">{task.title}</span>
                          <span className="small muted">{task.est_hours} hours</span>
                        </div>
                        <p className="small muted" style={{ margin: "4px 0 0", lineHeight: 1.55 }}>
                          {task.description}
                        </p>
                        <NoteBlock note={notes[task.id]} />
                        {task.resource_url ? (
                          <a
                            className="icon-link"
                            href={task.resource_url}
                            target="_blank"
                            rel="noreferrer noopener"
                            style={{ marginTop: 8 }}
                          >
                            <span aria-hidden="true">↗</span>
                            <span>{task.resource_title || "Open resource"}</span>
                          </a>
                        ) : null}
                      </div>
                    </form>
                  );
                })}

                {phase.milestone ? (
                  <div className="card card-flat" style={{ padding: 14 }}>
                    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                      <Badge tone={phase.milestone.achieved_at ? "good" : "warn"}>
                        {phase.milestone.achieved_at ? "Reached" : "Milestone"}
                      </Badge>
                      <strong style={{ fontSize: 15 }}>{phase.milestone.title}</strong>
                    </div>
                    <p className="small muted" style={{ margin: "6px 0 0" }}>
                      {phase.milestone.criteria}
                    </p>
                  </div>
                ) : null}
              </div>
            </details>
          );
        })}
      </div>

      <div className="row" style={{ gap: 12, marginTop: 20, flexWrap: "wrap" }}>
        <Link href="/assessment" className="btn btn-primary">
          Check a skill
        </Link>
        <Link href="/coach" className="btn btn-ghost">
          Ask the coach
        </Link>
      </div>
    </Shell>
  );
}
