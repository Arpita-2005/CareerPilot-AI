import Link from "next/link";
import { Shell } from "@/components/ui";
import { optionalUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const LOOP = [
  { step: "Profile", detail: "Degree, year, interests, hours you actually have." },
  { step: "Discovery", detail: "Roles ranked by fit against your interests and skills." },
  { step: "Assessment", detail: "Short quizzes, not self-rated confidence." },
  { step: "Gap analysis", detail: "Your readiness score and what is missing." },
  { step: "Roadmap", detail: "Phases ordered by prerequisites and your weekly hours." },
  { step: "Projects", detail: "Builds that close your gaps and give you proof." },
  { step: "Progress", detail: "Completion, streaks and a re-plan when life changes." },
];

const DIFFERENTIATORS = [
  {
    title: "Numbers you can trust",
    body: "Every score comes from a fixed formula, so it stays honest.",
  },
  {
    title: "AI that explains, not guesses",
    body: "Skills and scores are worked out first; the AI writes the wording.",
  },
  {
    title: "Plans that survive real life",
    body: "Change your weekly hours and the roadmap re-sequences, keeping finished work.",
  },
  {
    title: "Proof, not box-ticking",
    body: "Only passed quizzes and shipped projects with a link raise readiness.",
  },
  {
    title: "Projects that close your gaps",
    body: "Each project is picked for the gaps it closes and the proof it produces.",
  },
  {
    title: "A passport you can share",
    body: "Publish one page with your skills, progress and shipped projects.",
  },
];

export default async function LandingPage() {
  const user = await optionalUser();

  return (
    <Shell user={user}>
      <section style={{ padding: "34px 0 18px", maxWidth: 860 }}>
        <div className="row" style={{ gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <span className="badge badge-ai">✦ Free for students</span>
        </div>

        <h1 style={{ fontSize: "clamp(2.1rem, 5.4vw, 3.6rem)", lineHeight: 1.05, margin: "0 0 18px", letterSpacing: "-0.02em" }}>
          From career confusion to a <span className="gradient-text">clear plan</span>.
        </h1>

        <p className="lead" style={{ fontSize: "1.08rem", maxWidth: 620 }}>
          Pick a role, test what you really know, and get a week-by-week plan built around the hours you have.
        </p>

        <div className="row" style={{ gap: 12, marginTop: 26, flexWrap: "wrap" }}>
          <Link href={user ? "/dashboard" : "/login?demo=1"} className="btn btn-primary">
            {user ? "Open your dashboard" : "Try the demo student →"}
          </Link>
          <Link href={user ? "/explore" : "/login?mode=signup"} className="btn btn-ghost">
            {user ? "Explore career paths" : "Create a free account"}
          </Link>
        </div>

        {!user ? (
          <p className="small muted" style={{ marginTop: 14 }}>
            No sign-up needed — the sample student comes with a profile, roadmap and projects already done.
          </p>
        ) : null}
      </section>

      <section className="card panel-hero" style={{ marginTop: 22 }}>
        <div className="small muted" style={{ marginBottom: 14 }}>
          One connected loop, not eight disconnected tools
        </div>
        <div className="grid-4" style={{ gap: 12 }}>
          {LOOP.map((item) => (
            <div key={item.step} className="stack-sm" style={{ padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 12 }}>
              <div className="row" style={{ gap: 8 }}>
                <span className="step-dot step-dot-on" />
                <strong style={{ fontSize: 14 }}>{item.step}</strong>
              </div>
              <p className="small muted" style={{ margin: 0, lineHeight: 1.45 }}>
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ marginTop: 40 }}>
        <h2 style={{ fontSize: "1.5rem", margin: "0 0 6px" }}>What makes this different</h2>
        <p className="muted" style={{ margin: "0 0 18px" }}>
          A chatbot can talk about careers. This one keeps track of yours.
        </p>
        <div className="grid-2">
          {DIFFERENTIATORS.map((item) => (
            <div key={item.title} className="card card-flat">
              <h3 style={{ margin: "0 0 8px", fontSize: "1.02rem" }}>{item.title}</h3>
              <p className="small muted" style={{ margin: 0, lineHeight: 1.55 }}>
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{ marginTop: 40 }}>
        <h2 style={{ margin: "0 0 8px", fontSize: "1.25rem" }}>How the AI is used</h2>
        <p className="small muted" style={{ margin: "0 0 12px", maxWidth: 620, lineHeight: 1.6 }}>
          The AI writes the explanations, coach replies and interview feedback from your own results. If it is unavailable, a
          prepared answer appears instead and everything keeps working.
        </p>
        <Link href="/about" className="small" style={{ color: "var(--accent)" }}>
          What we calculate and what the AI writes →
        </Link>
      </section>
    </Shell>
  );
}
