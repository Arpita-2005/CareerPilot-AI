import { redirect } from "next/navigation";
import { getSessionUser, type SessionUser } from "./auth";
import { ensureSeeded } from "./seed";

/** Ensures schema + taxonomy exist before any page or action touches the DB. */
export function boot(): void {
  ensureSeeded();
}

export async function requireUser(): Promise<SessionUser> {
  boot();
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** For pages a signed-in student may also view when signed out. */
export async function optionalUser(): Promise<SessionUser | null> {
  boot();
  return getSessionUser();
}
