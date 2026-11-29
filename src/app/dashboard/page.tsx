import Link from "next/link";
import { Shell, Card, Meter, Badge } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { displayName, getProfile, latestGap, progressStats, readinessFor } from "@/lib/engine";
import { togglePassportAction, toggleTaskAction } from "@/lib/actions";
import { activityStreak, todayPlan } from "@/lib/engagement";
import { SubmitButton, TaskToggle } from "@/components/submit";
import { ReadinessRing } from "@/components/ring";

export const dynamic = "force-dynamic";

/** Level 0-5 → the four steps shown in the UI (None, Basic, Working, Strong). */
export function stepForLevel(level: number): number {
  if (level <= 0) return 0;
  if (level <= 2) return 1;
  if (level === 3) return 2;
  return 3;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();
  // Independent reads, run together so the page is not serialised behind the
  // slowest query on a pooled connection.
  const [profile, stats, gap, streak] = await Promise.all([
    getProfile(user.id),
    progressStats(user.id),
    latestGap(user.id),
    activityStreak(user.id),
  ]);
  const readiness = gap && profile?.target_role_id ? await readinessFor(user.id, profile.target_role_id) : null;
  const roadmap = stats.roadmap;
  const today = todayPlan(roadmap);
  const name = displayName(profile?.full_name, user.name);

  const readySkills = gap ? gap.existing.length : 0;
  const totalSkills = gap ? gap.existing.length + gap.gaps.length : 0;
  const nextSkill = gap?.gaps[0]?.name;

  const heroSentence = gap
    ? `${readySkills} of ${totalSkills} skills ready.${nextSkill ? ` Next goal: ${nextSkill}.` : ""}`
    : "Pick a role and we will measure exactly where you stand.";
  const heroSupport = gap
    ? today.tasks.length > 0
      ? `${today.tasks.length} task${today.tasks.length > 1 ? "s" : ""} lined up for today — about ${today.minutes} minutes.`
      : "Nothing scheduled today. Open your plan to see what comes next."
    : "Two minutes of setup, then your first ranked career list.";

  const primary = !profile?.onboarded
    ? { href: "/onboarding", label: "Set up my profile" }
    : !roadmap
      ? { href: "/roadmap", label: "Build my plan" }
      : { href: "/roadmap", label: "Open my plan" };

  const passportUrl = profile?.public_slug ? `/passport/${profile.public_slug}` : null;

  return (
    <Shell user={user} active="/dashboard">
      {!profile?.onboarded ? (
        <div className="banner" style={{ marginBottom: 20 }}>
          <div>
            <strong>Finish setting up</strong>
            <p className="small muted" style={{ margin: "2px 0 0" }}>
              Degree, interests and the hours you can really study. Takes about two minutes.
            </p>
          </div>
          <Link href="/onboarding" className="btn btn-primary btn-sm">
            Start
          </Link>
        </div>
      ) : null}

      <div className="home-head">
        <p className="home-greeting">
          {greeting()}, {name}
        </p>
        <h1>
          {gap ? (
            <>
              You&apos;re {Math.round(gap.readiness)}% ready for {gap.role.title}.
            </>
          ) : (
            <>Let&apos;s find your direction.</>
          )}
        </h1>
        <Link href="/explore" className="small" style={{ color: "var(--accent-text)" }} prefetch={false}>
          Change career goal
        </Link>
      </div>

      <Card className="hero">
        <div className="hero-main">
          <ReadinessRing value={gap?.readiness ?? 0} size={148} label="ready" />
          <div>
            <p className="hero-line">{heroSentence}</p>
            <p className="small muted" style={{ margin: "6px 0 0" }}>
              {heroSupport}
            </p>
          </div>
        </div>
        <Link href={primary.href} className="btn btn-primary">
          {primary.label}
        </Link>
      </Card>

      <Card>
        <div className="spread" style={{ marginBottom: 8, gap: 10, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0 }}>Today</h2>
          {today.tasks.length > 0 ? <span className="small muted">about {today.minutes} min</span> : null}
        </div>

        {today.tasks.length > 0 ? (
          <div className="today-list">
            {today.tasks.map((task) => (
              <div key={task.id} className="task-row">
                <form action={toggleTaskAction}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <TaskToggle done={false} />
                </form>
                <div className="task-body">
                  <Link href={`/roadmap#task-${task.id}`} className="task-name" prefetch={false}>
                    {task.title}
                  </Link>
                  <div className="small muted">
                    {task.est_hours} hour{task.est_hours === 1 ? "" : "s"} · {task.phase}
                  </div>
                </div>
                <Link href={`/roadmap#task-${task.id}`} className="btn btn-ghost btn-sm" prefetch={false}>
                  Start
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            {roadmap
              ? "Every task in your plan is done. Run a fresh gap analysis to find the next tier."
              : "Your plan appears here once you pick a role and generate a roadmap."}
          </p>
        )}
      </Card>

      <div className="grid-2 tiles">
        <Card className="tile">
          <div className="tile-label">Roadmap progress</div>
          <div className="tile-value">{roadmap ? `${stats.completion}%` : "—"}</div>
          {roadmap ? <Meter value={stats.completion} good={stats.completion >= 50} /> : null}
          <span className="small muted">
            {roadmap ? `${roadmap.totals.done} of ${roadmap.totals.tasks} tasks done` : "No plan yet"}
          </span>
        </Card>
        <Card className="tile">
          <div className="tile-label">Day streak</div>
          <div className="tile-value">{streak.days}</div>
          <span className="small muted">{streak.days > 0 ? "days in a row" : "finish a task to start one"}</span>
        </Card>
      </div>

      <details className="accordion" style={{ marginBottom: 16 }}>
        <summary>How is my score calculated?</summary>
        <div className="accordion-body">
          {readiness ? (
            <div className="stack-sm">
              {readiness.parts.map((part) => (
                <div key={part.key}>
                  <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                    <span className="small" style={{ fontWeight: 600 }}>
                      {part.label}
                      {part.scored ? ` · ${Math.round(part.weight * 100)}%` : " · not counted"}
                    </span>
                    <span className="small muted">{part.value}%</span>
                  </div>
                  <div style={{ margin: "6px 0" }}>
                    <Meter value={part.value} good={part.value >= 65} />
                  </div>
                  <p className="small muted" style={{ margin: 0 }}>
                    {part.note}
                  </p>
                </div>
              ))}
              <p className="small muted" style={{ margin: 0 }}>
                Ticking a task never raises this score — only verified skills and shipped work with a link do.
              </p>
            </div>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>
              Pick a target role first. Your score is built from how much of the role you already cover, how well you
              scored in assessments, and the projects you shipped with a public link.
            </p>
          )}
        </div>
      </details>

      <details className="accordion" style={{ marginBottom: 16 }}>
        <summary>View activity</summary>
        <div className="accordion-body">
          {stats.events.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>
              Nothing yet. Finishing a task or an assessment shows up here.
            </p>
          ) : (
            <div className="timeline">
              {stats.events.slice(0, 8).map((event, index) => (
                <div key={`${event.created_at}-${index}`} className="timeline-node">
                  <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                    <span className="small">{event.label}</span>
                    <span className="small muted">{new Date(event.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </details>

      <Card>
        <div className="spread" style={{ gap: 14, flexWrap: "wrap" }}>
          <div style={{ maxWidth: 520 }}>
            <h2 style={{ margin: "0 0 4px" }}>Career passport</h2>
            <p className="small muted" style={{ margin: 0 }}>
              A read-only page with your verified skills, plan progress and shipped projects — a link you can put on a
              résumé.
            </p>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            {passportUrl ? (
              <>
                <Badge tone={profile?.passport_public ? "good" : "warn"}>
                  {profile?.passport_public ? "Public" : "Private"}
                </Badge>
                {profile?.passport_public ? (
                  <Link href={passportUrl} className="btn btn-ghost btn-sm" prefetch={false}>
                    View
                  </Link>
                ) : null}
                <form action={togglePassportAction}>
                  <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Saving…">
                    {profile?.passport_public ? "Make private" : "Make public"}
                  </SubmitButton>
                </form>
              </>
            ) : (
              <span className="small muted">Available after onboarding.</span>
            )}
          </div>
        </div>
      </Card>
    </Shell>
  );
}
