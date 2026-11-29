import { NextResponse } from "next/server";
import { dbStatus, getPool, one } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Deployment health check.
 *
 * Proves the app is really talking to the connected PostgreSQL database (not a
 * local file) and reports whether the one-off seed has finished. Useful for the
 * deployment checklist and for showing persistence during the demo.
 */
export async function GET() {
  const status = await dbStatus();
  if (!status.ok) {
    return NextResponse.json(status, { status: 503 });
  }

  let seedVersion: string | null = null;
  let counts: Record<string, number> = {};
  let timings: Record<string, number> = {};
  try {
    const started = Date.now();
    // Phase timings: connection setup is separate from warm query cost, so a
    // slow page can be attributed to either instead of guessed at.
    const pool = getPool();
    const t0 = Date.now();
    await pool.query("SELECT 1");
    const firstQuery = Date.now() - t0;
    const t1 = Date.now();
    await pool.query("SELECT 1");
    const warmQuery = Date.now() - t1;

    const row = await one<{
      skills: number;
      roles: number;
      users: number;
      attempts: number;
      roadmaps: number;
      seed: string | null;
    }>(
      `SELECT (SELECT count(*) FROM skills) AS skills,
              (SELECT count(*) FROM career_roles) AS roles,
              (SELECT count(*) FROM users) AS users,
              (SELECT count(*) FROM attempts) AS attempts,
              (SELECT count(*) FROM roadmaps) AS roadmaps,
              (SELECT value FROM meta WHERE key = 'seed_version') AS seed`,
    );
    seedVersion = row?.seed ?? null;
    counts = {
      skills: Number(row?.skills ?? 0),
      roles: Number(row?.roles ?? 0),
      users: Number(row?.users ?? 0),
      attempts: Number(row?.attempts ?? 0),
      roadmaps: Number(row?.roadmaps ?? 0),
    };
    timings = { firstQueryMs: firstQuery, warmQueryMs: warmQuery, totalMs: Date.now() - started };
  } catch {
    // The meta table only exists once seeding has started; the status above is
    // still the useful part of the response in that case.
  }

  return NextResponse.json({ ...status, seedVersion, counts, timings });
}
