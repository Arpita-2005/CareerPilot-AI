import { Card, Badge } from "@/components/ui";

type AiRun = {
  feature: string;
  provider: string;
  model: string;
  status: string;
  latency_ms: number;
  created_at: string;
};

const FEATURE_LABELS: Record<string, string> = {
  gap: "Skill gap explanation",
  gap_narrative: "Skill gap explanation",
  roadmap: "Learning roadmap",
  roadmap_narrative: "Learning roadmap",
  coach: "Career coach",
  coach_answer: "Career coach",
  interview: "Interview feedback",
  interview_score: "Interview feedback",
  career_match: "Career match rationale",
  project_match: "Project rationale",
};

function label(feature: string): string {
  return FEATURE_LABELS[feature] ?? feature.replace(/[_-]+/g, " ");
}

function tone(status: string): "good" | "warn" {
  return status === "ok" || status === "success" ? "good" : "warn";
}

function when(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/**
 * Transparency panel: shows exactly which engine produced each piece of content.
 *
 * Every model call is logged by the AI adapter (feature, provider, model, latency,
 * outcome). Surfacing it turns "we use AI" from a claim into something a judge can
 * inspect, and it makes the deterministic fallback visible instead of hidden.
 */
export function AiActivity({ rows, provider }: { rows: AiRun[]; provider: string }) {
  return (
    <Card>
      <div className="spread" style={{ gap: 12, flexWrap: "wrap", marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem" }}>How this was generated</h2>
        <Badge tone="rules">{provider}</Badge>
      </div>
      <p className="small muted" style={{ margin: "0 0 14px", lineHeight: 1.55 }}>
        Readiness, coverage and gap ranking are always computed by the deterministic scoring engine. Language-model calls are
        logged below with their model and latency; when a call is unavailable the labelled rules-based explanation is used
        instead.
      </p>

      {rows.length === 0 ? (
        <p className="small muted" style={{ margin: 0 }}>
          No model calls recorded yet — everything you see was produced by the rules engine.
        </p>
      ) : (
        <div className="stack-sm">
          {rows.map((row, index) => (
            <div
              key={`${row.feature}-${row.created_at}-${index}`}
              className="spread"
              style={{ gap: 12, padding: "8px 0", borderTop: index === 0 ? "none" : "1px solid rgba(255,255,255,0.07)" }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.9rem" }}>{label(row.feature)}</div>
                <div className="tiny muted mono" style={{ marginTop: 2 }}>
                  {row.provider} · {row.model || "default model"}
                </div>
              </div>
              <div className="row" style={{ gap: 8, flexShrink: 0 }}>
                <span className="tiny muted">{row.latency_ms}ms</span>
                <span className="tiny muted">{when(row.created_at)}</span>
                <Badge tone={tone(row.status)}>{row.status === "ok" || row.status === "success" ? "model" : row.status}</Badge>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
