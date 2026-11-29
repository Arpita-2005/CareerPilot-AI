import Link from "next/link";
import { Shell, PageHead, Card, Badge, Meter, Kpi, AiTag } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { getProfile, latestGap, progressStats, readinessFor } from "@/lib/engine";
import { togglePassportAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";
import { ReadinessCard } from "@/components/readiness";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  // These reads are independent of each other. Running them in parallel keeps
  // the dashboard responsive on a pooled connection that is far from the app.
  const [profile, stats, gap] = await Promise.all([
    getProfile(user.id),
    progressStats(user.id),
    latestGap(user.id),
  ]);
  const readiness = gap && profile?.target_role_id ? await readinessFor(user.id, profile.target_role_id) : null;
  const roadmap = stats.roadmap;

  const nextTask = roadmap
    ? roadmap.phases.flatMap((phase) => phase.tasks.map((task) => ({ ...task, phase: phase.title }))).find((task) => task.status !== "done")
    : undefined;

  const passportUrl = profile?.public_slug ? `/passport/${profile.public_slug}` : null;

  return (
    <Shell user={user} active="/dashboard">
      <PageHead
        eyebrow="Career command centre"
        title={`Welcome back, ${profile?.full_name?.split(" ")[0] || user.name.split(" ")[0]}`}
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
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="stack">
          <Card>
            <div className="spread" style={{ marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: "1.02rem" }}>Your next action</h2>
              {roadmap ? <Badge tone="ai">from your plan</Badge> : null}
            </div>
            {nextTask ? (
              <>
                <p className="tiny muted" style={{ margin: "0 0 6px" }}>{nextTask.phase}</p>
                <h3 style={{ margin: "0 0 8px", fontSize: "1rem" }}>{nextTask.title}</h3>
                <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.55 }}>{nextTask.description}</p>
                <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                  <Link href="/roadmap" className="btn btn-primary btn-sm">Open roadmap →</Link>
                  {nextTask.resource_url ? (
                    <a className="btn btn-ghost btn-sm" href={nextTask.resource_url} target="_blank" rel="noreferrer">
                      Study resource ↗
                    </a>
                  ) : null}
                </div>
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
                <AiTag generatedBy={gap.generated_by} model={gap.model} />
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
