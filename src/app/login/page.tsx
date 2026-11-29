import Link from "next/link";
import { Shell, ErrorNote } from "@/components/ui";
import { optionalUser } from "@/lib/session";
import { demoAction, loginAction, signupAction } from "@/lib/actions";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; demo?: string }>;
}) {
  const params = await searchParams;
  const user = await optionalUser();
  const mode = params.mode === "signup" ? "signup" : "login";

  return (
    <Shell user={user}>
      <div style={{ maxWidth: 460, margin: "30px auto 0" }}>
        <h1 style={{ fontSize: "1.7rem", margin: "0 0 6px" }}>{mode === "signup" ? "Create your account" : "Welcome back"}</h1>
        <p className="muted" style={{ margin: "0 0 20px" }}>
          {mode === "signup"
            ? "Two minutes of setup, then the platform builds your career plan."
            : "Sign in to continue your roadmap."}
        </p>

        <div className="row" style={{ gap: 8, marginBottom: 18 }}>
          <Link href="/login" className={`chip${mode === "login" ? " chip-on" : ""}`}>
            Sign in
          </Link>
          <Link href="/login?mode=signup" className={`chip${mode === "signup" ? " chip-on" : ""}`}>
            Create account
          </Link>
        </div>

        <ErrorNote code={params.error} />

        <form action={mode === "signup" ? signupAction : loginAction} className="card stack">
          {mode === "signup" ? (
            <div className="field">
              <label className="label" htmlFor="name">
                Full name
              </label>
              <input className="input" id="name" name="name" placeholder="Aarav Sharma" autoComplete="name" required />
            </div>
          ) : null}

          <div className="field">
            <label className="label" htmlFor="email">
              Email
            </label>
            <input className="input" id="email" name="email" type="email" placeholder="you@college.edu" autoComplete="email" required />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              className="input"
              id="password"
              name="password"
              type="password"
              placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
            />
            {mode === "signup" ? <span className="hint">Stored as a scrypt hash. Never sent to the AI provider.</span> : null}
          </div>

          <button className="btn btn-primary btn-wide" type="submit">
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>

        <div className="divider" style={{ margin: "20px 0" }} />

        <form action={demoAction} className="card card-flat stack-sm">
          <div className="row" style={{ gap: 8 }}>
            <span className="badge badge-ai">Demo</span>
            <strong style={{ fontSize: 14 }}>Explore with the pre-built student</strong>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            <span className="mono">{DEMO_EMAIL}</span> / <span className="mono">{DEMO_PASSWORD}</span> — profile, assessments, gap
            analysis, roadmap and projects already populated.
          </p>
          <button className="btn btn-ghost btn-wide" type="submit">
            Enter demo account →
          </button>
        </form>
      </div>
    </Shell>
  );
}
