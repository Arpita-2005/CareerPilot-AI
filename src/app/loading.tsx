/**
 * Route-level loading skeleton.
 *
 * Pages are force-dynamic (they read the session and the database), so Next
 * streams this while the server component resolves. It keeps navigation feeling
 * instant even when a page triggers a model call.
 */
export default function Loading() {
  return (
    <main className="page fade-in" aria-busy="true" aria-live="polite">
      <div className="spread" style={{ alignItems: "flex-end", marginBottom: 22, gap: 18, flexWrap: "wrap" }}>
        <div style={{ maxWidth: 620, flex: "1 1 320px" }}>
          <div className="skel skel-line" style={{ width: 130, height: 10 }} />
          <div className="skel skel-line" style={{ width: "70%", height: 26, marginTop: 12 }} />
          <div className="skel skel-line" style={{ width: "90%", height: 12 }} />
        </div>
        <div className="skel" style={{ width: 180, height: 54 }} />
      </div>

      <div className="grid-4" style={{ marginBottom: 16 }}>
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="card card-flat">
            <div className="skel skel-line" style={{ width: 90, height: 10 }} />
            <div className="skel skel-line" style={{ width: 60, height: 24, marginTop: 10 }} />
            <div className="skel skel-line" style={{ width: "80%", height: 10, marginBottom: 0 }} />
          </div>
        ))}
      </div>

      <div className="grid-2">
        {[0, 1].map((index) => (
          <div key={index} className="card">
            <div className="skel skel-line" style={{ width: "45%", height: 16 }} />
            <div className="skel skel-line" style={{ width: "100%", height: 12 }} />
            <div className="skel skel-line" style={{ width: "92%", height: 12 }} />
            <div className="skel skel-line" style={{ width: "64%", height: 12, marginBottom: 0 }} />
          </div>
        ))}
      </div>

      <p className="tiny muted" style={{ marginTop: 18, textAlign: "center" }}>
        Loading your plan…
      </p>
    </main>
  );
}
