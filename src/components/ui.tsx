import Link from "next/link";
import type { ReactNode } from "react";
import { MobileNav } from "@/components/mobile-nav";
import { UserMenu } from "@/components/user-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { EmptyArt } from "@/components/illustrations";

/** Five destinations. Everything else lives behind the avatar menu. */
const NAV = [
  { href: "/dashboard", label: "Home" },
  { href: "/roadmap", label: "My Plan" },
  { href: "/assessment", label: "Skills" },
  { href: "/projects", label: "Projects" },
  { href: "/coach", label: "Coach" },
];

export function TopBar({ user, active }: { user?: { name: string } | null; active?: string }) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link href={user ? "/dashboard" : "/"} className="brand">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          CareerPilot AI
        </Link>

        {user ? (
          <nav className="navlinks" aria-label="Main sections">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                // Every route is authenticated and reads the database; prefetching
                // all of them on load starved the page the student was waiting for.
                prefetch={false}
                className={`navlink${active === item.href ? " navlink-on" : ""}`}
                aria-current={active === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        ) : (
          <nav className="navlinks" aria-label="Account">
            <Link href="/login" className="navlink" prefetch={false}>
              Log in
            </Link>
            <Link href="/login?mode=signup" className="btn btn-primary btn-sm" prefetch={false}>
              Get started
            </Link>
          </nav>
        )}

        <div className="row" style={{ gap: 8 }}>
          {user ? <UserMenu name={user.name} /> : <ThemeToggle />}
        </div>
      </div>

      {user ? <MobileNav active={active} /> : null}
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
    <div className="spread" style={{ alignItems: "flex-end", marginBottom: 22, gap: 16 }}>
      <div style={{ maxWidth: 640 }}>
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h1 style={{ marginBottom: lead ? 8 : 0 }}>{title}</h1>
        {lead ? <p className="lead">{lead}</p> : null}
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
    <div className={`bar${good ? " bar-fill-good" : ""}`}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Kpi({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="kpi">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {sub ? <div className="small muted">{sub}</div> : null}
    </div>
  );
}

/**
 * Provenance for AI-written text: one small sparkle with a tooltip. Scores come
 * from the scoring engine, so they carry no badge at all — the "How is this
 * calculated?" link on each page explains them once, in plain language.
 */
export function AiTag({ generatedBy }: { generatedBy: string; model?: string }) {
  if (generatedBy !== "ai") return null;
  return (
    <span className="badge badge-ai" title="AI-generated from your own profile, gaps and plan">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2l1.9 5.6L19.5 9.5 13.9 11.4 12 17l-1.9-5.6L4.5 9.5l5.6-1.9z" />
      </svg>
      AI-generated
    </span>
  );
}

export function Empty({ title, body, cta }: { title: string; body: string; cta?: ReactNode }) {
  return (
    <div className="card center" style={{ padding: 36 }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
        <EmptyArt />
      </div>
      <h3 style={{ marginBottom: 8 }}>{title}</h3>
      <p className="muted" style={{ margin: "0 auto 18px", maxWidth: 420 }}>
        {body}
      </p>
      {cta}
    </div>
  );
}

export function StepDots({ steps, current }: { steps: string[]; current: number }) {
  const step = Math.min(current + 1, steps.length);
  return (
    <div className="row" style={{ gap: 12, marginBottom: 18 }}>
      <span className="small" style={{ color: "var(--accent-text)", fontWeight: 600 }}>
        Step {step} of {steps.length}
      </span>
      <div className="step-dots" role="list" aria-label={`Journey progress: step ${step} of ${steps.length}`}>
        {steps.map((label, idx) => (
          <div key={label} className="row" style={{ gap: 6 }} role="listitem">
            <span className={`step-dot${idx <= current ? " step-dot-on" : ""}`} />
            <span className="small muted">{label}</span>
          </div>
        ))}
      </div>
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
  return (
    <div className="badge badge-bad" style={{ marginBottom: 12, width: "100%", padding: "10px 12px", borderRadius: 10 }}>
      {messages[code] ?? "Something went wrong. Try again."}
    </div>
  );
}
