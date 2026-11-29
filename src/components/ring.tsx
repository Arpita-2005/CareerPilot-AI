/**
 * Readiness ring — presentation only.
 *
 * The number is passed in from the existing scoring engine; this component draws
 * it. It carries an accessible label so the value is readable to a screen reader
 * instead of existing only as an SVG stroke.
 */
/** Level 0-5 → the four steps shown in the UI (None, Basic, Working, Strong). */
export function levelStep(level: number): number {
  if (level <= 0) return 0;
  if (level <= 2) return 1;
  if (level === 3) return 2;
  return 3;
}

export function ReadinessRing({
  value,
  size = 140,
  label = "ready",
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;

  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% ${label}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-label">
        <strong>{pct}%</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
