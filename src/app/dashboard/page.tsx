import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Kpi, AiTag } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { displayName, getProfile, latestGap, progressStats, readinessFor } from "@/lib/engine";
import { replanAction, togglePassportAction } from "@/lib/actions";
import { activityStreak, interviewReadiness, paceStatus, todayPlan } from "@/lib/engagement";
import { SubmitButton } from "@/components/submit";
import { ReadinessCard } from "@/components/readiness";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  // These reads are independent of each other. Running them in parallel keeps
  // the dashboard responsive on a pooled connection that is far from the app.
  const [profile, stats, gap, streak, interview] = await Promise.all([
    getProfile(user.id),
    progressStats(user.id),
    latestGap(user.id),
    activityStreak(user.id),
    interviewReadiness(user.id),
  ]);
  const readiness = gap && profile?.target_role_id ? await readinessFor(user.id, profile.target_role_id) : null;
  const roadmap = stats.roadmap;
  const today = todayPlan(roadmap);
  const pace = paceStatus(roadmap);

  const passportUrl = profile?.public_slug ? `/passport/${profile.public_slug}` : null;

  return (
    <Shell user={user} active="/dashboard">
      <PageHead
        eyebrow="Career command centre"
        title={`Welcome back, ${displayName(profile?.full_name, user.name)}`}
        lead={
          gap
            ? `Target: ${gap.role.title}. Readiness ${gap.readiness}% — the plan below is the shortest path from here.`
            : "Start with discovery: pick a target role, then we can measure and plan."
        }
      />

      {!profile?.onboarded ? (
        <Card className="panel-hero" style={{ marginBottom: 16 }}>
          <div className="spread" style={{ gap: 14, flexWrap: "wrap" }}>
            <div>
              <h2 style={{ margin: "0 0 6px", fontSize: "1.1rem" }}>Set up your profile</h2>
              <p className="small muted" style={{ margin: 0 }}>
                Two minutes: degree, interests, and the hours you can realistically study each week.
              </p>
            </div>
            <Link href="/onboarding" className="btn btn-primary">Start onboarding →</Link>
          </div>
        </Card>
      ) : null}

      <div className="grid-4" style={{ marginBottom: 16 }}>
        <Card className="card-flat">
          <Kpi label="Role readiness" value={`${stats.readiness}%`} sub={gap ? gap.role.title : "no target yet"} />
        </Card>
        <Card className="card-flat">
          <Kpi label="Roadmap" value={`${stats.completion}%`} sub={roadmap ? `${roadmap.totals.done}/${roadmap.totals.tasks} tasks` : "not generated"} />
        </Card>
        <Card className="card-flat">
          <Kpi label="Skills tracked" value={stats.skills.length} sub={`${stats.assessments} assessment answers`} />
        </Card>
        <Card className="card-flat">
          <Kpi label="Milestones" value={`${stats.milestonesDone}/${stats.milestonesTotal}`} sub="roadmap checkpoints" />
        </Card>
        <Card className="card-flat">
          <Kpi
            label="Day streak"
            value={streak.days}
            sub={streak.days > 0 ? "active days in a row" : "finish a task to start one"}
          />
        </Card>
        <Card className="card-flat">
          <Kpi
            label="Interview readiness"
            value={`${interview.percent}%`}
            sub={interview.attempts > 0 ? `${interview.attempts} answers · best ${interview.best}/5` : "no practice yet"}
          />
        </Card>
      </div>

      {pace.behind && roadmap ? (
        <Card className="card-flat" style={{ marginBottom: 16, borderColor: "rgba(251,191,36,0.45)" }}>
          <div className="row" style={{ gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
            <Badge tone="warn">Behind schedule</Badge>
            <strong style={{ fontSize: "0.95rem" }}>About {pace.shortfallHours} hours behind your own pace</strong>
          </div>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.55 }}>
            You planned {roadmap.weekly_hours}h a week and have finished {pace.doneHours}h of the ~{pace.expectedHours}h expected by
            now. At these hours the rest needs about {pace.weeksNeeded} weeks. One tap re-plans it — nothing you finished is lost.
          </p>
          <form action={replanAction} className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <input type="hidden" name="weekly_hours" value={roadmap.weekly_hours} />
            <input type="hidden" name="timeline_weeks" value={Math.max(roadmap.timeline_weeks, pace.weeksNeeded)} />
            <input type="hidden" name="reason" value="Behind schedule — extend the timeline to match my real pace" />
            <SubmitButton className="btn btn-primary btn-sm" pendingLabel="Re-planning…">
              Re-plan my plan →
            </SubmitButton>
          </form>
        </Card>
      ) : null}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          <Card>
            <div className="spread" style={{ marginBottom: 12, gap: 10, flexWrap: "wrap" }}>
              <h2 style={{ margin: 0, fontSize: "1.02rem" }}>Today</h2>
              <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                {streak.days > 0 ? <Badge tone="good">{streak.days}-day streak</Badge> : null}
                {today.tasks.length > 0 ? <Badge>{today.minutes} min</Badge> : null}
              </div>
            </div>
            {today.tasks.length > 0 ? (
              <>
                <p className="small muted" style={{ margin: "0 0 10px" }}>
                  {today.tasks.length} task{today.tasks.length > 1 ? "s" : ""} — about {today.minutes} minutes. Start with the first.
                </p>
                <div className="stack-sm">
                  {today.tasks.map((task) => (
                    <div key={task.id} className="card card-flat" style={{ padding: 12 }}>
                      <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                        <div style={{ minWidth: 0 }}>
                          <span className="tiny mono muted">
                            {task.phase} · {task.est_hours}h
                          </span>
                          <strong style={{ display: "block", fontSize: "0.95rem", marginTop: 2 }}>{task.title}</strong>
                        </div>
                        <Link href={`/roadmap#task-${task.id}`} className="btn btn-primary btn-sm">
                          Start →
                        </Link>
                      </div>
                      <p className="small muted" style={{ margin: "6px 0 0", lineHeight: 1.5 }}>{task.description}</p>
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
                  ))}
                </div>
                {today.remaining > today.tasks.length ? (
                  <p className="tiny muted" style={{ margin: "10px 0 0" }}>
                    {today.remaining - today.tasks.length} more tasks after these.{" "}
                    <Link href="/roadmap" style={{ color: "var(--accent)" }}>
                      See the full plan →
                    </Link>
                  </p>
                ) : null}
              </>
            ) : roadmap ? (
              <p className="small" style={{ margin: 0, color: "var(--good)" }}>
                Every task in your current roadmap is complete. Re-run your gap analysis to find the next tier.
              </p>
            ) : (
              <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                <Link href={profile?.target_role_id ? "/gap" : "/explore"} className="btn btn-primary btn-sm">
                  {profile?.target_role_id ? "Run gap analysis →" : "Discover roles →"}
                </Link>
                <Link href="/assessment" className="btn btn-ghost btn-sm">Take assessment</Link>
              </div>
            )}
            <div className="divider" />
            <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
              <span className="tiny muted">
                {pace.behind
                  ? `${pace.shortfallHours}h behind the pace you set (${pace.doneHours}h done of ~${pace.expectedHours}h expected).`
                  : "On track for the hours you committed."}
              </span>
              <Link href="/roadmap#checkin" className="btn btn-ghost btn-sm">
                Weekly check-in (2 min) →
              </Link>
            </div>
          </Card>

          <Card>
            <div className="spread" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: "1.02rem" }}>Recent progress</h2>
              <Link
                href={profile?.public_slug ? `/passport/${profile.public_slug}` : "/onboarding"}
                className="tiny"
                style={{ color: "var(--accent)" }}
              >
                passport
              </Link>
            </div>
            {stats.events.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>No activity yet — completing a task or assessment will show up here.</p>
            ) : (
              <div className="timeline">
                {stats.events.slice(0, 6).map((event, index) => (
                  <div key={`${event.created_at}-${index}`} className="timeline-node">
                    <div className="spread" style={{ gap: 10, flexWrap: "wrap" }}>
                      <span className="small">{event.label}</span>
                      <span className="tiny muted">{new Date(event.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="stack">
          {gap ? (
            <Card>
              <div className="spread" style={{ marginBottom: 10 }}>
                <h2 style={{ margin: 0, fontSize: "1.02rem" }}>Readiness</h2>
                <AiTag generatedBy={gap.generated_by} />
              </div>
              <Meter value={gap.readiness} good={gap.readiness >= 65} />
              <p className="small muted" style={{ margin: "10px 0 0" }}>{gap.identified_gap}</p>
              <div className="row" style={{ gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                <Link href="/gap" className="btn btn-ghost btn-sm">Full gap analysis →</Link>
              </div>
            </Card>
          ) : null}

          {readiness ? (
            <ReadinessCard breakdown={readiness} roleTitle={gap?.role.title ?? "your target role"} />
          ) : null}

          <Card>
            <h2 style={{ margin: "0 0 6px", fontSize: "1.02rem" }}>Career passport</h2>
            <p className="small muted" style={{ margin: "0 0 12px" }}>
              A public page showing verified skills, roadmap progress and shipped projects — the artefact you can paste into an
              application.
            </p>
            {profile?.public_slug ? (
              <div className="stack-sm">
                {profile.passport_public ? (
                  <Link href={`/passport/${profile.public_slug}`} className="small" style={{ color: "var(--accent)" }}>
                    /passport/{profile.public_slug} ↗
                  </Link>
                ) : (
                  <p className="small muted" style={{ margin: 0 }}>
                    Private — make it public to get a shareable link.
                  </p>
                )}
                <div className="row" style={{ gap: 8 }}>
                  <form action={togglePassportAction}>
                    <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Saving…">
                      {profile.passport_public ? "Make private" : "Make public"}
                    </SubmitButton>
                  </form>
                  <Badge tone={profile.passport_public ? "good" : "warn"}>
                    {profile.passport_public ? "public" : "private"}
                  </Badge>
                </div>
              </div>
            ) : (
              <p className="small muted" style={{ margin: 0 }}>
                Complete onboarding to create your passport link.
              </p>
            )}
          </Card>

          <Card>
            <h2 style={{ margin: "0 0 10px", fontSize: "1.02rem" }}>Quick links</h2>
            <div className="stack-sm">
              <Link href="/assessment" className="small">→ Verify another skill</Link>
              <Link href="/projects" className="small">→ Find a gap-closing project</Link>
              <Link href="/coach" className="small">→ Ask the career coach</Link>
              <Link href="/interview" className="small">→ Practise an interview question</Link>
            </div>
          </Card>
        </div>
      </div>
    </Shell>
  );
}
