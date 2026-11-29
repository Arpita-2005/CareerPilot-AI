import Link from "next/link";
import { Shell, PageHead, Card, Badge } from "@/components/ui";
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
        sub=""
        lead="What the rules engine decides, what the AI writes, and every tool involved."
      />

      <div className="grid grid-2">
        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Rules decide</h2>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
            Scores are deterministic and repeatable, so two students with the same evidence always see the same numbers.
          </p>
          <ul className="list-reset small muted" style={{ lineHeight: 1.7 }}>
            <li>• Readiness = 55% skill coverage + 30% demonstrated proficiency + 15% project evidence</li>
            <li>• Career fit ranking from your stated interests and current levels</li>
            <li>• Gap priority from role importance × distance below the required level</li>
            <li>• Roadmap sequencing by prerequisites, then importance, inside your real hours</li>
          </ul>
        </Card>

        <Card>
          <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>AI explains</h2>
          <p className="small muted" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
            The model never changes a score. It turns the rules engine&apos;s output into language, questions and feedback, and
            every response is validated JSON with a rules-based fallback.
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
          <Badge tone={aiOn ? "ai" : "rules"}>{aiOn ? "Live AI configured" : "Fallback mode"}</Badge>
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
            ? "If the model times out, hits a quota limit or returns invalid JSON, the app shows a cached or rules-based explanation and says so. Nothing breaks."
            : "No key is configured right now, so every AI block shows its rules-based equivalent. Add GEMINI_API_KEY in Settings to switch explanations on."}
        </p>
      </Card>

      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: "1.05rem" }}>Free learning resources</h2>
        <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>
          Roadmap tasks point only at free, publicly available material — official documentation, freeCodeCamp, NPTEL, YouTube
          playlists, TryHackMe and similar. The coach is instructed to use that catalogue and refuse to invent links.
        </p>
        <div className="row" style={{ gap: 10, marginTop: 14, flexWrap: "wrap" }}>
          <Link className="btn btn-ghost btn-sm" href="/dashboard">
            Back to dashboard
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/roadmap">
            Open roadmap
          </Link>
        </div>
      </Card>
    </Shell>
  );
}
