import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/lib/actions";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/explore", label: "Explore" },
  { href: "/assessment", label: "Assess" },
  { href: "/gap", label: "Gaps" },
  { href: "/roadmap", label: "Roadmap" },
  { href: "/projects", label: "Projects" },
  { href: "/coach", label: "Coach" },
  { href: "/interview", label: "Interview" },
];

export function TopBar({ user, active }: { user?: { name: string } | null; active?: string }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href={user ? "/dashboard" : "/"} className="brand">
          <span className="brand-mark">◈</span> CareerPilot <span className="gradient-text">AI</span>
        </Link>

        {user ? (
          <nav className="navlinks">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                // Every route is authenticated and hits the database. Prefetching
                // all eight on load fired eight concurrent server renders, which
                // starved the page the student was actually waiting for.
                prefetch={false}
                className={`navlink${active === item.href ? " navlink-on" : ""}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="row" style={{ gap: 10 }}>
          {user ? (
            <>
              <span className="small muted" style={{ maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user.name}
              </span>
              <form action={logoutAction}>
                <button className="btn btn-ghost btn-sm" type="submit">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="btn btn-primary btn-sm">
              Start free
            </Link>
          )}
        </div>
      </div>

      {user ? (
        <nav className="mobilenav">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={`navlink${active === item.href ? " navlink-on" : ""}`}>
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

export function Shell({
  user,
  active,
  children,
}: {
  user?: { name: string } | null;
  active?: string;
  children: ReactNode;
}) {
  return (
    <>
      <TopBar user={user} active={active} />
      <main className="page fade-in">{children}</main>
    </>
  );
}

export function PageHead({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="spread" style={{ alignItems: "flex-end", marginBottom: 22, gap: 18, flexWrap: "wrap" }}>
      <div style={{ maxWidth: 720 }}>
        {eyebrow ? <div className="tiny mono muted" style={{ letterSpacing: "0.14em", textTransform: "uppercase" }}>{eyebrow}</div> : null}
        <h1 style={{ fontSize: "clamp(1.6rem, 3vw, 2.3rem)", margin: "6px 0 8px", lineHeight: 1.15 }}>{title}</h1>
        {lead ? <p className="lead" style={{ margin: 0 }}>{lead}</p> : null}
      </div>
      {actions ? <div className="row" style={{ gap: 10 }}>{actions}</div> : null}
    </div>
  );
}

export function Card({
  children,
  className = "",
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <section className={`card ${className}`} style={style}>
      {children}
    </section>
  );
}

export function Badge({ tone = "", children }: { tone?: "" | "ai" | "rules" | "good" | "warn" | "bad"; children: ReactNode }) {
  return <span className={`badge${tone ? ` badge-${tone}` : ""}`}>{children}</span>;
}

export function Meter({ value, max = 100, good = false }: { value: number; max?: number; good?: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  return (
    <div className={`bar${good || pct >= 70 ? " bar-fill-good" : pct >= 40 ? " bar-fill-warn" : ""}`}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Kpi({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="kpi">
      <div className="tiny mono muted" style={{ textTransform: "uppercase", letterSpacing: "0.12em" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, margin: "6px 0 2px", lineHeight: 1.1 }}>{value}</div>
      {sub ? <div className="small muted">{sub}</div> : null}
    </div>
  );
}

/**
 * Shows whether the text came from the model or from the deterministic engine.
 *
 * The model name and endpoint deliberately stay out of student-facing UI; they
 * live on /about and in the README so a student sees provenance, not plumbing.
 */
export function AiTag({ generatedBy }: { generatedBy: string; model?: string }) {
  if (generatedBy === "ai") {
    return (
      <Badge tone="ai">
        <span title="Written by the AI model from your own profile, gaps and roadmap. Scores stay rules-based.">✦ AI generated</span>
      </Badge>
    );
  }
  return <Badge tone="rules">⚙ Rules engine</Badge>;
}

export function Empty({ title, body, cta }: { title: string; body: string; cta?: ReactNode }) {
  return (
    <div className="card card-flat center" style={{ padding: 34 }}>
      <h3 style={{ margin: "0 0 8px" }}>{title}</h3>
      <p className="muted" style={{ margin: "0 auto 16px", maxWidth: 460 }}>{body}</p>
      {cta}
    </div>
  );
}

export function StepDots({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="step-dots">
      {steps.map((step, idx) => (
        <div key={step} className="row" style={{ gap: 6 }}>
          <span className={`step-dot${idx <= current ? " step-dot-on" : ""}`} />
          <span className="tiny muted">{step}</span>
        </div>
      ))}
    </div>
  );
}

export function ErrorNote({ code }: { code?: string }) {
  const messages: Record<string, string> = {
    email: "That email address does not look valid.",
    password: "Use a password with at least 8 characters.",
    exists: "An account with that email already exists — sign in instead.",
    credentials: "Email or password is incorrect.",
    missing: "Fill in every required field.",
  };
  if (!code) return null;
  return <div className="badge badge-bad" style={{ marginBottom: 12 }}>{messages[code] ?? "Something went wrong. Try again."}</div>;
}
