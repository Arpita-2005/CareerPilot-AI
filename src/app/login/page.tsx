import Link from "next/link";
import { ErrorNote } from "@/components/ui";
import { optionalUser } from "@/lib/session";
import { demoAction, loginAction, signupAction } from "@/lib/actions";
import { PasswordField } from "@/components/password-field";
import { DemoAutoLogin } from "@/components/demo-auto";
import { LoginArt } from "@/components/illustrations";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; error?: string; demo?: string }>;
}) {
  const params = await searchParams;
  const user = await optionalUser();
  const mode = params.mode === "signup" ? "signup" : "login";
  const signup = mode === "signup";

  return (
    <div className="auth-split">
      <aside className="auth-side">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            CP
          </span>
          <span>CareerPilot AI</span>
        </Link>
        <div>
          <h2 style={{ fontSize: 24, margin: "0 0 10px" }}>A plan you can actually finish</h2>
          <p className="small muted" style={{ margin: 0 }}>
            Built for Indian college students with 3–10 hours a week.
          </p>
        </div>
        <ul className="list-reset small stack-sm" style={{ color: "var(--muted)" }}>
          <li>• Career options ranked for you</li>
          <li>• Honest skill checks, not self-ratings</li>
          <li>• Free resources and projects that count</li>
        </ul>
        <LoginArt />
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <Link href="/" className="brand" style={{ marginBottom: 24 }}>
            <span className="brand-mark" aria-hidden="true">
              CP
            </span>
            <span>CareerPilot AI</span>
          </Link>

          <h1 style={{ fontSize: 24, margin: "0 0 6px" }}>{signup ? "Create your account" : "Welcome back"}</h1>
          <p className="small muted" style={{ margin: "0 0 20px" }}>
            {signup ? "Two minutes to set up, then your plan is built." : "Sign in to continue your plan."}
          </p>

          <div className="row" style={{ gap: 8, marginBottom: 16 }}>
            <Link href="/login" className={`chip${!signup ? " chip-on" : ""}`}>
              Sign in
            </Link>
            <Link href="/login?mode=signup" className={`chip${signup ? " chip-on" : ""}`}>
              Create account
            </Link>
          </div>

          <ErrorNote code={params.error} />

          {params.demo === "1" && !user ? (
            <div style={{ marginBottom: 16 }}>
              <DemoAutoLogin />
            </div>
          ) : null}

          <form action={signup ? signupAction : loginAction} className="card stack">
            {signup ? (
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
              <input
                className="input"
                id="email"
                name="email"
                type="email"
                placeholder="you@college.edu"
                autoComplete="email"
                required
              />
            </div>

            <PasswordField
              autoComplete={signup ? "new-password" : "current-password"}
              placeholder={signup ? "At least 8 characters" : "Your password"}
              hint={signup ? "Stored securely as a hash." : undefined}
            />

            <button className="btn btn-primary btn-wide" type="submit">
              {signup ? "Create account" : "Sign in"}
            </button>
          </form>

          <div className="divider" style={{ margin: "18px 0" }} />

          <form action={demoAction}>
            <button className="btn btn-ghost btn-wide" type="submit">
              Try the demo student
            </button>
          </form>

          <p className="small muted" style={{ marginTop: 16 }}>
            {signup ? (
              <>
                Already have an account? <Link href="/login">Sign in</Link>
              </>
            ) : (
              <>
                New here? <Link href="/login?mode=signup">Create a free account</Link>
              </>
            )}
          </p>

          {user ? (
            <p className="small muted" style={{ marginTop: 8 }}>
              You are signed in as {user.name}. <Link href="/dashboard">Go to Home</Link>
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
