import Link from "next/link";
import { optionalUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const STEPS = [
  {
    title: "Tell us where you are",
    body: "Your year, interests and the hours you really have. Takes two minutes.",
  },
  {
    title: "See what is missing",
    body: "Short quizzes score your skills honestly, then show the gaps that matter for your goal.",
  },
  {
    title: "Follow a weekly plan",
    body: "A week-by-week plan with free resources, projects and progress you can show.",
  },
];

const FEATURES = [
  { title: "A plan, not a chatbot", body: "Every week has named tasks, hours and free resources." },
  { title: "Honest skill checks", body: "Quiz results set your level — not how confident you feel." },
  { title: "Projects that count", body: "Build work that closes your gaps and proves it with a link." },
  { title: "Re-plan when life changes", body: "Exams coming? Change your hours and the plan re-orders." },
];

export default async function LandingPage() {
  const user = await optionalUser();

  return (
    <div>
      <header className="land-nav">
        <div className="land-wrap row" style={{ justifyContent: "space-between", minHeight: 64, gap: 12 }}>
          <Link href="/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              CP
            </span>
            <span>CareerPilot AI</span>
          </Link>
          <nav className="row" style={{ gap: 8 }} aria-label="Account">
            {user ? (
              <Link href="/dashboard" className="btn btn-primary btn-sm">
                Open my plan
              </Link>
            ) : (
              <>
                <Link href="/login" className="btn btn-ghost btn-sm">
                  Log in
                </Link>
                <Link href="/login?mode=signup" className="btn btn-primary btn-sm">
                  Get started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <div className="land-wrap">
        <section className="land-hero">
          <div>
            <span className="pill">Free for students</span>
            <h1 style={{ fontSize: "clamp(2rem, 4.4vw, 2.9rem)", lineHeight: 1.12, margin: "18px 0 14px" }}>
              From career confusion to a <span style={{ color: "var(--accent-text)" }}>clear plan</span>
            </h1>
            <p className="lead" style={{ margin: 0 }}>
              Find the right tech career, see the skills you are missing, and follow a weekly plan you can actually finish.
            </p>
            <div className="row" style={{ gap: 12, marginTop: 26, flexWrap: "wrap" }}>
              <Link href={user ? "/dashboard" : "/login?demo=1"} className="btn btn-primary">
                {user ? "Open my plan" : "Try the demo"}
              </Link>
              <Link href={user ? "/explore" : "/login?mode=signup"} className="btn btn-ghost">
                {user ? "See career options" : "Create free account"}
              </Link>
            </div>
          </div>

          <div className="land-shot" aria-hidden="true">
            <div className="land-shot-bar">
              <span className="land-shot-dot" />
              <span className="land-shot-dot" />
              <span className="land-shot-dot" />
            </div>
            <div className="land-shot-body">
              <div>
                <div className="small muted">Good evening, Aarav</div>
                <div style={{ fontSize: 18, fontWeight: 600, marginTop: 2 }}>You&apos;re 46% ready for Data Analyst</div>
              </div>
              <div className="card card-flat" style={{ padding: 16, display: "flex", gap: 16, alignItems: "center" }}>
                <div
                  style={{
                    width: 76,
                    height: 76,
                    borderRadius: 999,
                    border: "8px solid var(--accent-soft)",
                    borderTopColor: "var(--accent)",
                    borderRightColor: "var(--accent)",
                    flex: "0 0 auto",
                  }}
                />
                <div>
                  <div className="small" style={{ fontWeight: 600 }}>
                    3 of 8 skills ready
                  </div>
                  <div className="small muted" style={{ marginTop: 2 }}>
                    Next goal: SQL joins
                  </div>
                  <div className="btn btn-primary btn-sm" style={{ marginTop: 10 }}>
                    Continue
                  </div>
                </div>
              </div>
              <div className="card card-flat" style={{ padding: 16 }}>
                <div className="small" style={{ fontWeight: 600, marginBottom: 10 }}>
                  Today · 55 min
                </div>
                {["Practise SQL joins", "Read: window functions"].map((task) => (
                  <div key={task} className="row" style={{ gap: 10, padding: "6px 0" }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 5,
                        border: "1.5px solid var(--line)",
                        display: "inline-block",
                      }}
                    />
                    <span className="small">{task}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="how" style={{ margin: "16px 0 8px" }}>
          <h2 id="how" style={{ fontSize: 24, margin: "0 0 16px" }}>
            How it works
          </h2>
          <div className="land-steps">
            {STEPS.map((step, idx) => (
              <div key={step.title} className="card">
                <span className="badge">{idx + 1}</span>
                <h3 style={{ fontSize: 20, margin: "12px 0 6px" }}>{step.title}</h3>
                <p className="small muted" style={{ margin: 0 }}>
                  {step.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="features" style={{ margin: "32px 0 0" }}>
          <h2 id="features" style={{ fontSize: 24, margin: "0 0 16px" }}>
            What you get
          </h2>
          <div className="land-grid">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="card">
                <h3 style={{ fontSize: 20, margin: "0 0 6px" }}>{feature.title}</h3>
                <p className="small muted" style={{ margin: 0 }}>
                  {feature.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="land-band">
          <h2 style={{ fontSize: 24, margin: "0 0 8px" }}>Start with your first week</h2>
          <p className="small muted" style={{ margin: "0 auto 20px", maxWidth: 460 }}>
            No credit card. No setup calls. Open the demo student and look around.
          </p>
          <Link href={user ? "/dashboard" : "/login?demo=1"} className="btn btn-primary">
            {user ? "Open my plan" : "Try the demo"}
          </Link>
        </section>

        <footer className="land-foot">
          <span className="small muted">CareerPilot AI · built for Indian college students</span>
          <span className="row" style={{ gap: 16 }}>
            <Link href="/about" className="small">
              About
            </Link>
            <Link href="/login" className="small">
              Log in
            </Link>
          </span>
        </footer>
      </div>
    </div>
  );
}
