"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Global error boundary.
 *
 * A failed model call or database hiccup must not drop the student onto Next's
 * default error screen. This keeps the product frame, states plainly that the
 * saved plan is untouched, and offers a retry.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Surfaced in the browser console only — never rendered to the student.
    console.error("CareerPilot error boundary:", error.message);
  }, [error]);

  return (
    <main className="page fade-in">
      <div className="card" style={{ maxWidth: 620, margin: "60px auto", padding: 30 }}>
        <div className="badge badge-bad" style={{ marginBottom: 12 }}>
          Something went wrong
        </div>
        <h1 style={{ fontSize: "1.5rem", margin: "0 0 10px" }}>That step did not finish</h1>
        <p className="small muted" style={{ lineHeight: 1.6, margin: "0 0 18px" }}>
          Your profile, assessments, gap analysis and roadmap are stored — nothing was lost. This is usually a slow or failed
          AI provider call; the deterministic engine still works, so retrying normally succeeds.
        </p>
        {error.digest ? <p className="tiny mono muted" style={{ margin: "0 0 16px" }}>ref {error.digest}</p> : null}
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-primary" type="button" onClick={reset}>
            Try again
          </button>
          <Link href="/dashboard" className="btn btn-ghost">
            Back to dashboard
          </Link>
          <Link href="/gap" className="btn btn-ghost">
            Re-run gap analysis
          </Link>
        </div>
      </div>
    </main>
  );
}
