"use client";

import { useEffect } from "react";

/**
 * Route-level error boundary.
 *
 * Without this, a failed database read (or an exhausted connection pool) left
 * the student on a blank screen. Every page now offers a retry instead.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page fade-in">
      <div className="card" style={{ maxWidth: 560, margin: "48px auto", textAlign: "center" }}>
        <h1 style={{ fontSize: "1.3rem", margin: "0 0 8px" }}>This page could not load</h1>
        <p className="small muted" style={{ margin: "0 0 18px", lineHeight: 1.6 }}>
          Your saved profile, assessment results and roadmap are safe. Retry the page — if it keeps failing, the database may be
          briefly unreachable and a retry in a minute usually clears it.
        </p>
        <button className="btn btn-primary" type="button" onClick={() => reset()}>
          Retry
        </button>
      </div>
    </main>
  );
}
