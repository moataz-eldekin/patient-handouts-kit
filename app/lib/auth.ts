/**
 * Who is logged in, and what they may do.
 *   admin       manages accounts, reads the library and every visit, and says which clinicians work on a visit
 *   editor      writes handouts, sees no visit
 *   clinician   approves handouts, and works on the visits of their own patients
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Refusal } from "./http";
import { where, withoutStoppedRun } from "./pipeline";
import { readSessionToken, SESSION_COOKIE } from "./session";
import { getLibrary, getUser, getVisit, updateVisit } from "./store";
import type { Library, Role, User, Visit, VisitView } from "./types";
import { buildView } from "./view";

export async function getCurrentUser(): Promise<User | null> {
  const id = readSessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  return id ? ((await getUser(id)) ?? null) : null;
}

/** For pages: goes to the login page, or home when the role is not allowed. */
export async function requirePageUser(...roles: Role[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect("/");
  return user;
}

/** For API routes: throws a Refusal (401 or 403). */
export async function requireApiUser(...roles: Role[]): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new Refusal(401, { title: "Please log in", message: "Your session has ended. Log in again in another tab, then come back here. Your text is still on this page." });
  if (roles.length && !roles.includes(user.role)) throw new Refusal(403, { title: "Not allowed", message: "Your account cannot do this." });
  return user;
}

const onTeam = (user: User, v: Visit) => user.role === "clinician" && v.team.some((t) => t.id === user.id);
export const canSee = (user: User, v: Visit): boolean => user.role === "admin" || onTeam(user, v);
const noVisit = () => new Refusal(404, { title: "Not found", message: "This visit does not exist, or you may not see it." });

/** The visit as this user may see it. */
export const viewFor = (user: User, v: Visit, lib: Library): VisitView => buildView(withoutStoppedRun(v), lib, where(), { canEdit: onTeam(user, v), calls: true });

/** For pages: undefined when this user may not see the visit. */
export async function visitFor(user: User, id: string): Promise<VisitView | undefined> {
  const v = await getVisit(id);
  return v && canSee(user, v) ? viewFor(user, v, await getLibrary()) : undefined;
}
export async function requireVisit(id: string): Promise<{ visit: VisitView }> {
  const visit = await visitFor(await requireApiUser("clinician", "admin"), id);
  if (!visit) throw noVisit();
  return { visit };
}
/** Every change to a visit. The right to change it is checked inside the lock, with the visit as it is at that moment. */
export async function changeVisit(id: string, change: (v: Visit, lib: Library, user: User) => void, ...also: Role[]): Promise<{ visit: VisitView }> {
  const user = await requireApiUser("clinician", ...also);
  const { visit, library } = await updateVisit(id, (v, lib) => {
    if (!onTeam(user, v) && !also.includes(user.role)) throw noVisit();
    Object.assign(v, withoutStoppedRun(v)); // work that a restart ended is not "still going"
    change(v, lib, user);
  });
  // A person who took themselves off the visit gets the answer to that save, and cannot open it any more.
  return { visit: viewFor(user, visit, library) };
}
