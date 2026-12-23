/** Small made-up data for the tests. */
import { linesFromText } from "../lib/lines";
import type { Handout, HandoutContent, HandoutVersion, Item, Library, Match, Status, User, Visit } from "../lib/types";

export const AT = "2026-12-01T09:00:00.000Z";
export const nair: User = { id: "u-nair", role: "clinician", email: "", name: "Dr. Nair", createdAt: AT };
export const haddad: User = { id: "u-haddad", role: "clinician", email: "", name: "Dr. Haddad", createdAt: AT };
export const dana: User = { id: "u-dana", role: "editor", email: "", name: "Dana", createdAt: AT };

export const content = (over: Partial<HandoutContent> = {}): HandoutContent => ({
  title: "Ankle sprain", language: "en", fromMonths: 120, toYears: null, topic: "Ankle sprain", notFor: ["A broken ankle"], source: "Test", reviewBy: "2099-12-31", sample: false,
  sections: [{ heading: "What to do", text: "Rest the ankle.\nTake ibuprofen with food." }, { heading: "Call us if", text: "It gets worse." }], ...over,
});
export const version = (over: Partial<HandoutVersion> = {}): HandoutVersion => ({ ...content(), n: 1, by: "Dana", at: AT, approved: { by: "Dr. Nair", at: AT }, ...over });
export const handout = (id: string, over: Partial<HandoutVersion> = {}): Handout => ({ id, versions: [version(over)], log: [] });
export const library = (...handouts: Handout[]): Library => ({ rev: 1, handouts });

export const TEXT = "She rolled her ankle.\nNo ibuprofen, she takes apixaban.\nHer brother has asthma.";
export function makeVisit(over: Partial<Visit> = {}): Visit {
  const text = over.text ?? TEXT;
  return {
    id: "v1", createdAt: AT, updatedAt: AT, version: 1, demo: false, title: "Visit", createdBy: { id: nair.id, name: nair.name }, team: [{ id: nair.id, name: nair.name }], sourceName: "Test",
    text, lines: linesFromText(text), ageMonths: 30 * 12, language: "en", patientRev: 0, readWith: [{ id: "ankle", n: 1 }], unread: [], items: [], note: { text: "", rev: 0 }, earlier: [], log: [], calls: [], ...over,
  };
}
export const match = (first: Status, second?: Status, conflicts: { handoutLine: number; noteLines: number[] }[] = []): Match => ({ n: 1, first: { status: first, lines: [1] }, second: second && { status: second, lines: [1], conflicts }, problem: second ? undefined : "M1's reply was cut off." });
export const item = (id: string, m?: Match, over: Partial<Item> = {}): Item => ({ handout: id, n: 1, match: m, rev: 0, ...over });
