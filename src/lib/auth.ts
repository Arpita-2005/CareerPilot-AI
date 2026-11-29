import crypto from "node:crypto";
import { cookies } from "next/headers";
import { nowIso, one, run, uid } from "./db";

const COOKIE_NAME = "careerpilot_session";
const SESSION_DAYS = 30;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  is_demo: number;
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export async function createSession(userId: string): Promise<void> {
  const id = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [id, userId, expires.toISOString()]);

  const store = await cookies();
  store.set(COOKIE_NAME, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const id = store.get(COOKIE_NAME)?.value;
  if (id) run("DELETE FROM sessions WHERE id = ?", [id]);
  store.delete(COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const id = store.get(COOKIE_NAME)?.value;
  if (!id) return null;

  const row = one<SessionUser & { expires_at: string }>(
    `SELECT u.id, u.email, u.name, u.is_demo, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ?`,
    [id],
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    run("DELETE FROM sessions WHERE id = ?", [id]);
    return null;
  }
  return { id: row.id, email: row.email, name: row.name, is_demo: row.is_demo };
}

export function createUser(email: string, password: string, name: string, isDemo = false) {
  const id = uid("usr");
  run("INSERT INTO users (id, email, password_hash, name, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?)", [
    id,
    email.toLowerCase().trim(),
    hashPassword(password),
    name.trim() || email.split("@")[0],
    isDemo ? 1 : 0,
    nowIso(),
  ]);
  run(
    `INSERT INTO profiles (user_id, full_name, updated_at, public_slug)
     VALUES (?, ?, ?, ?)`,
    [id, name.trim() || email.split("@")[0], nowIso(), `student-${id.slice(-6)}`],
  );
  return id;
}

export function findUserByEmail(email: string) {
  return one<{ id: string; password_hash: string; name: string }>("SELECT id, password_hash, name FROM users WHERE email = ?", [
    email.toLowerCase().trim(),
  ]);
}
