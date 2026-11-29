import Link from "next/link";

/**
 * 404 page. Also what a visitor sees for a private Career Passport, so it must
 * explain the difference between "no such page" and "not shared publicly".
 */
export default function NotFound() {
  return (
    <main className="page fade-in">
      <div className="card" style={{ maxWidth: 620, margin: "60px auto", padding: 30 }}>
        <div className="badge" style={{ marginBottom: 12 }}>
          404
        </div>
        <h1 style={{ fontSize: "1.5rem", margin: "0 0 10px" }}>This page does not exist</h1>
        <p className="small muted" style={{ lineHeight: 1.6, margin: "0 0 18px" }}>
          If you followed a Career Passport link, the owner may have set it back to private — passports only render while the
          student has sharing switched on.
        </p>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <Link href="/dashboard" className="btn btn-primary">
            Go to dashboard
          </Link>
          <Link href="/" className="btn btn-ghost">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
