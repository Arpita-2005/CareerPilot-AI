import { AsyncLocalStorage } from "node:async_hooks";
import crypto from "node:crypto";
import { Pool, types, type PoolClient } from "pg";
import { SCHEMA } from "./schema";

/**
 * PostgreSQL persistence (Supabase).
 *
 * CareerPilot used to run on a single-file SQLite database, which reset every
 * time the app was redeployed because the container filesystem is ephemeral.
 * Data now lives in the connected Supabase Postgres instance so a student's
 * profile, assessments, roadmap and project progress survive redeploys.
 *
 * Call sites keep writing `?` placeholders; they are translated to `$1..$n`
 * here so the SQL stays portable and readable.
 */

export type Row = Record<string, unknown>;

/* --------------------------------------------------------------- connection */

// COUNT(*) and other int8 aggregates come back as strings in pg by default,
// which would silently turn numeric comparisons into string comparisons.
types.setTypeParser(20, (value) => (value === null ? null : Number(value)));
types.setTypeParser(1700, (value) => (value === null ? null : Number(value)));

let pool: Pool | undefined;

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function buildPool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    // Fail loudly and explicitly: never fall back to temporary local storage,
    // which would look like it works and then lose student data on redeploy.
    throw new Error(
      "DATABASE_URL is not configured. CareerPilot requires PostgreSQL (Supabase): " +
        "add DATABASE_URL under Settings -> Environment variables.",
    );
  }

  const url = new URL(raw);
  // sslmode is passed through the `ssl` object below instead.
  url.searchParams.delete("sslmode");
  url.searchParams.delete("ssl");

  const ca = process.env.SUPABASE_DB_CA_CERT;
  const ssl = ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false };

  return new Pool({
    connectionString: url.toString(),
    ssl,
    max: Number(process.env.PG_POOL_MAX ?? 10),
    connectionTimeoutMillis: 20_000,
    // A page render needs several queries. Opening a fresh TLS connection to the
    // pooler costs about a second, so idle connections are kept alive much
    // longer than the gap between two clicks instead of being torn down.
    idleTimeoutMillis: 300_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
}

export function getPool(): Pool {
  if (!pool) pool = buildPool();
  return pool;
}

/* ------------------------------------------------------------------ schema */

let schemaReady: Promise<void> | undefined;

/**
 * Bumped whenever SCHEMA changes. Recording it in the meta table lets a request
 * skip the DDL batch entirely: re-creating 26 tables and 14 indexes on every
 * render cost roughly two seconds of round trips over the pooler, which made
 * pages sit on their loading shell.
 */
const SCHEMA_VERSION = "2026-11-29.2";

/** Idempotent migration: creates every table/index the app expects. */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      const client = await getPool().connect();
      try {
        // Fast path: a previous run already built this exact schema version.
        try {
          const current = await client.query<{ value: string }>(
            "SELECT value FROM meta WHERE key = 'schema_version'",
          );
          if (current.rows[0]?.value === SCHEMA_VERSION) return;
        } catch {
          // The meta table does not exist yet on a brand-new database.
        }

        await client.query("BEGIN");
        await client.query("SET LOCAL statement_timeout = '180s'");
        await client.query(SCHEMA);
        await client.query("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
        await client.query(
          "INSERT INTO meta (key, value) VALUES ('schema_version', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
          [SCHEMA_VERSION],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    })().catch((error) => {
      schemaReady = undefined; // allow a later request to retry
      throw error;
    });
  }
  return schemaReady;
}

/* ------------------------------------------------------------------ queries */

const txStore = new AsyncLocalStorage<PoolClient>();

/** Translate `?` placeholders into Postgres `$n` placeholders. */
function toPg(sql: string): string {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

/** pg rejects `undefined`, and integer columns cannot take JS booleans. */
function normaliseParams(params: unknown[]): unknown[] {
  return params.map((value) => {
    if (value === undefined) return null;
    if (value === true) return 1;
    if (value === false) return 0;
    return value;
  });
}

async function execute(sql: string, params: unknown[]) {
  await ensureSchema();
  const text = toPg(sql);
  const values = normaliseParams(params);
  const client = txStore.getStore();
  if (client) return client.query(text, values);
  return getPool().query(text, values);
}

export async function all<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await execute(sql, params);
  return result.rows as T[];
}

export async function one<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  const result = await execute(sql, params);
  return result.rows[0] as T | undefined;
}

export async function run(sql: string, params: unknown[] = []): Promise<void> {
  await execute(sql, params);
}

/**
 * Run `fn` inside a single transaction. Queries issued through all/one/run
 * inside the callback automatically use the transaction's connection.
 */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const existing = txStore.getStore();
  if (existing) return fn(existing);

  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Supabase cancels statements after a few seconds by default. A seed or a
    // multi-step write over the pooler legitimately needs longer, and being
    // cancelled mid-transaction is what left pages stuck on their loading shell.
    await client.query("SET LOCAL statement_timeout = '180s'");
    const result = await txStore.run(client, () => fn(client));
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/* ------------------------------------------------------------------ helpers */

export const uid = (prefix: string) => `${prefix}_${crypto.randomBytes(9).toString("hex")}`;
export const nowIso = () => new Date().toISOString();

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string" || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/* ------------------------------------------------------------------- status */

export type DbStatus =
  | { ok: true; mode: "postgres"; host: string; database: string; tables: number; latencyMs: number }
  | { ok: false; mode: "postgres"; error: string };

/** Used by the health endpoint so deployments can prove the DB is really connected. */
export async function dbStatus(): Promise<DbStatus> {
  const startedAt = Date.now();
  try {
    const host = new URL(process.env.DATABASE_URL ?? "postgresql://unknown").hostname;
    await ensureSchema();
    const row = await one<{ database: string; tables: number }>(
      `SELECT current_database() AS database,
              (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public') AS tables`,
    );
    return {
      ok: true,
      mode: "postgres",
      host,
      database: String(row?.database ?? ""),
      tables: Number(row?.tables ?? 0),
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return { ok: false, mode: "postgres", error: String((error as Error)?.message ?? error).slice(0, 300) };
  }
}
