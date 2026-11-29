import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./auth";
import { ensureSeeded } from "./seed";

/** Ensures schema + taxonomy exist before any page or action touches the DB. */
export async function boot(): Promise<void> {
  await ensureSeeded();
}

export async function requireUser(): Promise<SessionUser> {
  // Schema setup and the session lookup do not depend on each other, and every
  // query already ensures the schema itself. Running them together saves a full
  // round trip on a database that is ~150ms away.
  const [user] = await Promise.all([getSessionUser(), boot()]);
  if (!user) redirect("/login");
  return user;
}

/** For pages a signed-in student may also view when signed out. */
export async function optionalUser(): Promise<SessionUser | null> {
  boot();
  return await getSessionUser();
}
