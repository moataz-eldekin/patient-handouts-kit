/** The list of visits on the first page. */
import { canSee, viewFor } from "./auth";
import type { Lang, Library, State, User, Visit } from "./types";

export type VisitRow = { id: string; title: string; createdAt: string; ageMonths: number; language: Lang; team: string[]; running: boolean; notChecked: boolean; state: State; toDecide: number; given: number };
export function workFor(user: User, visits: Visit[], lib: Library): VisitRow[] {
  return visits
    .filter((v) => canSee(user, v))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((v) => {
      const s = viewFor(user, v, lib);
      return { id: s.id, title: s.title, createdAt: s.createdAt, ageMonths: s.ageMonths, language: s.language, team: s.team.map((t) => t.name), running: s.running, notChecked: Boolean(s.notChecked), state: s.state, toDecide: s.toDecide, given: s.given };
    });
}
