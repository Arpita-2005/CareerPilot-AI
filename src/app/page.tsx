import Link from "next/link";
import { Shell } from "@/components/ui";
import { optionalUser } from "@/lib/session";
import { isAIEnabled } from "@/lib/ai";

export const dynamic = "force-dynamic";

const LOOP = [
  { step: "Profile", detail: "Degree, year, interests, hours you actually have." },
  { step: "Discovery", detail: "Roles ranked by fit against your interests and current skills." },
  { step: "Assessment", detail: "Scored questions, not self-reported confidence." },
  { step: "Gap analysis", detail: "Readiness score and a prioritised list of missing skills." },
  { step: "Roadmap", detail: "Phases sequenced by prerequisites and your weekly hours." },
  { step: "Projects", detail: "Builds that close your specific gaps and produce evidence." },
  { step: "Progress", detail: "Completion, milestones and a re-plan when life changes." },
];

const DIFFERENTIATORS = [
  {
    title: "Grounded, not generative theatre",
    body: "Every score, skill and resource comes from a curated taxonomy. The model only explains computed facts, and its JSON is schema-validated before it reaches you — so it cannot invent a course link or a proficiency level.",
  },
  {
    title: "Deterministic core, AI on top",
    body: "Role fit, readiness and roadmap sequencing run in a rules engine. If no LLM key is configured the product still works, and each output is labelled AI-generated or rules-engine so you always know what produced it.",
  },
  {
    title: "Re-planning with a visible diff",
    body: "Life changes: exams arrive, hours shrink. Change your availability and the roadmap re-sequences — showing exactly which tasks were added, removed or moved, instead of silently resetting your progress.",
  },
  {
    title: "Evidence-weighted skills",
    body: "Self-rating, assessment score and completed work combine into one effective level. Finishing a task or shipping a project moves the needle; ticking a box does not.",
  },
  {
    title: "Projects that close your gaps",
    body: "Each recommendation is scored by how many of your highest-priority gaps it closes while staying achievable — with a rubric that tells you when it is genuinely portfolio-ready.",
  },
  {
    title: "A passport you can share",
    body: "Publish a read-only page with your target role, verified skill levels, roadmap progress and shipped projects — a link you can put on a résumé.",
  },
];

export default async function LandingPage() {
  const user = await optionalUser();
  const aiOn = isAIEnabled();

  return (
    <Shell user={user}>
      <section style={{ padding: "34px 0 18px", maxWidth: 860 }}>
        <div className="row" style={{ gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <span className="badge badge-ai">✦ AI career development platform</span>
          <span className="badge">{aiOn ? "AI explanations enabled" : "Runs on the built-in rules engine"}</span>
        </div>

        <h1 style={{ fontSize: "clamp(2.1rem, 5.4vw, 3.6rem)", lineHeight: 1.05, margin: "0 0 18px", letterSpacing: "-0.02em" }}>
          From career confusion to a <span className="gradient-text">clear, provable plan</span>.
        </h1>

        <p className="lead" style={{ fontSize: "1.08rem", maxWidth: 660 }}>
          Students are told to &ldquo;learn AI&rdquo; or &ldquo;do DSA&rdquo; without knowing which role they are aiming at, what they are
          actually missing, or what to do on Monday morning. CareerPilot AI closes that loop: discovery, honest assessment, gap
          analysis, a week-by-week roadmap, portfolio projects and progress tracking — in one connected workflow.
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
            Demo account: <span className="mono">demo@careerpilot.ai</span> / <span className="mono">demo1234</span> — pre-loaded with a
            profile, assessment history and a roadmap.
          </p>
        ) : null}
      </section>

      <section className="card panel-hero" style={{ marginTop: 22 }}>
        <div className="tiny mono muted" style={{ letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 14 }}>
          One connected loop — not eight disconnected tools
        </div>
        <div className="grid-4" style={{ gap: 12 }}>
          {LOOP.map((item, idx) => (
            <div key={item.step} className="stack-sm" style={{ padding: "12px 14px", border: "1px solid var(--line)", borderRadius: 12 }}>
              <div className="row" style={{ gap: 8 }}>
                <span className="step-dot step-dot-on" />
                <strong style={{ fontSize: 14 }}>{item.step}</strong>
                <span className="tiny muted mono" style={{ marginLeft: "auto" }}>
                  0{idx + 1}
                </span>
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
          A generic chatbot can talk about careers. This platform computes your position and keeps it honest.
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
        <div className="spread" style={{ gap: 20, flexWrap: "wrap" }}>
          <div style={{ maxWidth: 560 }}>
            <h2 style={{ margin: "0 0 8px", fontSize: "1.25rem" }}>How the AI is used — and how it is constrained</h2>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
              The LLM writes the gap narrative, the roadmap rationale, grounded coach answers and interview feedback. It receives
              only this student&apos;s computed facts and the curated resource catalogue, must reply in a validated JSON shape, and
              falls back to deterministic text on any failure. Nothing is invented: scores and skill lists are computed before the
              model is called, and every generated block is tagged.
            </p>
          </div>
          <div className="stack-sm" style={{ minWidth: 240 }}>
            <span className={`badge ${aiOn ? "badge-good" : "badge-warn"}`}>
              {aiOn ? "LLM configured" : "No LLM key configured"}
            </span>
            <span className="tiny muted">
              {aiOn
                ? "AI explanations are enabled for this deployment."
                : "Set GEMINI_API_KEY (Google AI Studio free tier) to enable generated explanations. Everything else keeps working without it."}
            </span>
          </div>
        </div>
      </section>
    </Shell>
  );
}
