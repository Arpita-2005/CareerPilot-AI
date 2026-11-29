import { Card, Badge, Meter } from "@/components/ui";
import type { ReadinessBreakdown } from "@/lib/engine";

/**
 * Explains the readiness score line by line.
 *
 * Judges and students both ask "why this number?". Every component is shown with
 * its weight and the points it contributed, so the score is auditable instead of
 * being a black box — and it makes clear that ticking tasks cannot inflate it.
 */
export function ReadinessCard({
  breakdown,
  roleTitle,
}: {
  breakdown: ReadinessBreakdown;
  roleTitle?: string;
}) {
  const scored = breakdown.parts.filter((part) => part.scored);
  const momentum = breakdown.parts.find((part) => !part.scored);
  const earned = scored.reduce((sum, part) => sum + part.points, 0);

  return (
    <Card>
      <div className="spread" style={{ gap: 12, flexWrap: "wrap", marginBottom: 4 }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem" }}>
          Why you are {breakdown.readiness}% ready{roleTitle ? ` for ${roleTitle}` : ""}
        </h2>
        <Badge tone="rules">rules engine · deterministic</Badge>
      </div>
      <p className="small muted" style={{ margin: "0 0 16px", lineHeight: 1.55 }}>
        {earned} of 100 points earned from things you can prove. Numbers are computed by the scoring engine, never by the
        language model.
      </p>

      {scored.map((part) => (
        <div key={part.key} style={{ marginBottom: 16 }}>
          <div className="spread" style={{ gap: 10, marginBottom: 2 }}>
            <strong style={{ fontSize: "0.92rem" }}>
              {part.label}{" "}
              <span className="tiny muted" style={{ fontWeight: 400 }}>
                · {Math.round(part.weight * 100)}% weight
              </span>
            </strong>
            <span className="tiny mono muted">{part.points} pts</span>
          </div>
          <Meter value={part.value} good={part.value >= 60} />
          <p className="tiny muted" style={{ margin: "6px 0 0", lineHeight: 1.5 }}>
            {part.note}
          </p>
        </div>
      ))}

      {momentum ? (
        <div style={{ borderTop: "1px solid rgba(255,255,255,0.09)", paddingTop: 14, marginTop: 2 }}>
          <div className="spread" style={{ gap: 10, marginBottom: 2 }}>
            <strong style={{ fontSize: "0.9rem" }}>{momentum.label}</strong>
            <span className="tiny mono muted">{momentum.value}% · 0 pts</span>
          </div>
          <Meter value={momentum.value} good={momentum.value >= 60} />
          <p className="tiny muted" style={{ margin: "6px 0 0", lineHeight: 1.5 }}>
            {momentum.note}
          </p>
        </div>
      ) : null}
    </Card>
  );
}
