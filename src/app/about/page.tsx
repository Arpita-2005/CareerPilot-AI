import Link from "next/link";
import { Shell, PageHead, Card } from "@/components/ui";
import { optionalUser } from "@/lib/session";
import { isAIEnabled } from "@/lib/ai";

export const dynamic = "force-dynamic";

/**
 * Credits and AI transparency.
 *
 * The student UI used to print the raw endpoint and model name under every AI
 * block. Provenance belongs here and in the README instead, so the product reads
 * as a product rather than a debug console.
 */
export default async function AboutPage() {
  const user = await optionalUser();
  const aiOn = isAIEnabled();
  const model = process.env.GEMINI_MODEL || process.env.LLM_MODEL || "gemini-2.5-flash";

  return (
    <Shell user={user} active="about">
      <PageHead
        eyebrow="About"
        title="How CareerPilot AI works"
        lead="What we calculate, what the AI writes, and every tool involved."
      />

      <div className="grid grid-2">
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>What we calculate</h2>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
            Scores use fixed formulas, so two students with the same evidence see the same numbers.
          </p>
          <ul className="list-reset small muted" style={{ lineHeight: 1.7 }}>
            <li>• Readiness = 55% skills the role needs + 30% proven skill level + 15% shipped projects</li>
            <li>• Career fit from your interests and current skill levels</li>
            <li>• Gap priority from how important a skill is and how far below it you are</li>
            <li>• Roadmap order by prerequisites, then importance, inside your real hours</li>
          </ul>
        </Card>

        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>What the AI writes</h2>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
            The AI never changes a score. It turns those results into explanations, questions and feedback, and falls back to a
            prepared answer if it cannot respond.
          </p>
          <ul className="list-reset small muted" style={{ lineHeight: 1.7 }}>
            <li>• Career explanations and gap narratives</li>
            <li>• Assessment question variation and per-question explanations</li>
            <li>• Task rationales, re-plan summaries, coach answers</li>
            <li>• Interview questions and rubric-based answer scoring</li>
          </ul>
        </Card>
      </div>

      <Card>
        <div className="spread" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: "1.05rem" }}>AI tools, APIs and models</h2>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Layer</th>
                <th>What is used</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Model provider</td>
                <td>Google AI Studio (Gemini API)</td>
                <td>Free tier; called server-side only</td>
              </tr>
              <tr>
                <td>Model id</td>
                <td className="mono">{aiOn ? model : "not configured"}</td>
                <td>Set with GEMINI_MODEL; invalid ids fall back to a working default</td>
              </tr>
              <tr>
                <td>API surface</td>
                <td>Gemini OpenAI-compatible chat completions</td>
                <td>Strict JSON output, validated with Zod, one repair retry, 15s timeout</td>
              </tr>
              <tr>
                <td>Keys</td>
                <td>GEMINI_API_KEY</td>
                <td>Server-side environment variable only — never shipped to the browser or committed</td>
              </tr>
              <tr>
                <td>Database</td>
                <td>Supabase PostgreSQL</td>
                <td>Profiles, assessments, roadmaps, tasks, projects, check-ins, chat</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="tiny muted" style={{ marginTop: 12, lineHeight: 1.6 }}>
          {aiOn
            ? "If the AI times out or hits a limit, the app shows a prepared explanation and says so. Nothing breaks."
            : "Explanations are prepared in advance right now, so every AI block shows a written equivalent."}
        </p>
      </Card>

      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Free learning resources</h2>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
          Roadmap tasks link only to free material — official docs, freeCodeCamp, NPTEL, YouTube and TryHackMe.
        </p>
      </Card>

      <div id="privacy">
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Your data</h2>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
            Your profile, quiz answers, roadmap and projects stay in your account and are used only to personalise your plan. We
            do not sell or share them.
          </p>
        </Card>
      </div>

      <p className="tiny muted" style={{ marginTop: 18, lineHeight: 1.6 }}>
        CareerPilot AI was built with AI-assisted development tools.
      </p>
    </Shell>
  );
}
