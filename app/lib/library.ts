/** Every change to a handout. Each function runs inside the store's lock and throws a Refusal when it is not allowed. */
import { randomUUID } from "node:crypto";
import { isDemoMode, today } from "./config";
import { bodyLines, contentOf, handoutState, isApproved, isLang, latest, readingGrade } from "./handouts";
import { Refusal, textField } from "./http";
import type { Handout, HandoutContent, HandoutVersion, Lang, Library, LogEntry, Section, User } from "./types";
import type { HandoutState } from "./handouts";

const refuse = (title: string, message: string, status = 409) => new Refusal(status, { title, message });
const bad = (message: string) => refuse("Check the form", message, 400);
const log = (h: Handout, by: User, what: string) => void h.log.push({ at: new Date().toISOString(), by: by.name, byId: by.id, what });
export const MAX_BODY = 6000;

/** The handout from a form, checked field by field. */
export function handoutInput(body: Record<string, unknown>): HandoutContent {
  const title = textField(body.title, "The title", 100, true);
  if (!isLang(body.language)) throw bad("Choose the language.");
  const { fromMonths, toYears } = body;
  if (typeof fromMonths !== "number" || !Number.isInteger(fromMonths) || fromMonths < 0 || fromMonths > 120 * 12) throw bad("Enter the youngest age.");
  if (toYears !== null && (typeof toYears !== "number" || !Number.isInteger(toYears) || toYears < 0 || toYears > 120)) throw bad("Enter the oldest age in years, or leave it empty.");
  if (toYears !== null && (toYears + 1) * 12 <= fromMonths) throw bad("The oldest age is below the youngest age.");
  const reviewBy = textField(body.reviewBy, "The review date", 10, true);
  const date = new Date(`${reviewBy}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewBy) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== reviewBy) throw bad("Enter the review date.");
  if (!Array.isArray(body.sections) || !body.sections.length || body.sections.length > 12) throw bad("Write 1 to 12 sections.");
  const sections = (body.sections as unknown[]).map((s, i): Section => {
    const o = (s && typeof s === "object" ? s : {}) as Record<string, unknown>;
    return { heading: textField(o.heading, `The heading of section ${i + 1}`, 80, true).replace(/\s+/g, " "), text: bodyLines(textField(o.text, `The text of section ${i + 1}`, MAX_BODY, true).replace(/\r\n?/g, "\n")).join("\n"), ...(o.help === true ? { help: true as const } : {}) };
  });
  if (sections.reduce((n, s) => n + s.text.length, 0) > MAX_BODY) throw bad(`The text can be at most ${MAX_BODY} characters in all.`);
  if (sections.flatMap((s) => bodyLines(s.text)).length > 60) throw bad("The text can have at most 60 lines.");
  const notFor = bodyLines(textField(body.notFor, "Not for", 600).replace(/\r\n?/g, "\n"));
  return { title: title.replace(/\s+/g, " "), language: body.language as Lang, fromMonths, toYears: toYears as number | null, topic: textField(body.topic, "The topic", 160, true).replace(/\s+/g, " "), notFor, source: textField(body.source, "The source", 200, true), reviewBy, sample: body.sample === true, sections };
}

/** Adds a handout. When the same form was sent before and its answer got lost, that handout is returned and nothing is added. */
export function addHandout(lib: Library, content: HandoutContent, clientKey: string | undefined, by: User): Handout {
  const twin = clientKey && lib.handouts.find((h) => h.clientKey === clientKey);
  if (twin) return twin;
  const h: Handout = { id: randomUUID(), clientKey, versions: [{ ...content, n: 1, by: by.name, at: new Date().toISOString() }], log: [] };
  log(h, by, "Added the handout. It needs approval");
  lib.handouts.push(h);
  return h;
}

/** A change makes a new version, and that version needs approval. `from` is the version on the page of the editor. */
export function editHandout(h: Handout, content: HandoutContent, from: unknown, by: User): void {
  const now = latest(h);
  if (from !== now.n) throw refuse("This handout changed", `Somebody saved version ${now.n} since you started. Nothing was saved. Your text is still here, and the page shows both versions.`);
  if (JSON.stringify(contentOf(now)) === JSON.stringify(content)) throw refuse("Nothing to save", "The handout is the same as before.", 400);
  h.versions.push({ ...content, n: now.n + 1, by: by.name, at: new Date().toISOString() });
  log(h, by, `Saved version ${now.n + 1}. It needs approval`);
}

/** `n` is the version that the clinician read. Versions never change, so the number names the text. */
export function approve(h: Handout, n: unknown, by: User): void {
  const v = latest(h);
  if (n !== v.n) throw refuse("This handout changed", `There is a version ${v.n} now. Read it, then approve it.`);
  if (v.reviewBy < today()) throw refuse("Past its review date", `The review date was ${v.reviewBy}. An editor must read the text again and set a new date.`);
  if (v.approved && !v.approved.demo) throw refuse("Already approved", `${v.approved.by} approved this version.`);
  v.approved = { by: by.name, byId: by.id, at: new Date().toISOString() };
  log(h, by, `Approved version ${v.n}`);
}
export function withdraw(h: Handout, n: unknown, by: User): void {
  const v = latest(h);
  if (n !== v.n) throw refuse("This handout changed", `There is a version ${v.n} now. The page now shows it.`);
  if (!v.approved) throw refuse("Not approved", "This version is not approved.");
  v.approved = undefined;
  log(h, by, `Took back the approval of version ${v.n}`);
}

export type HandoutView = { id: string; now: HandoutVersion; state: HandoutState; versions: HandoutVersion[]; log: LogEntry[]; grade?: number };
/** The handout as the pages show it. An approval that counts only in demo mode is left out when it does not count. */
export function handoutView(h: Handout): HandoutView {
  const demo = isDemoMode();
  const versions = h.versions.map((v) => (v.approved && !isApproved(v, demo) ? { ...v, approved: undefined } : v));
  return { id: h.id, now: versions[versions.length - 1], state: handoutState(h, today(), demo), versions, log: h.log, grade: readingGrade(latest(h)) };
}
export type LibraryRow = { id: string; title: string; topic: string; language: Lang; fromMonths: number; toYears: number | null; reviewBy: string; n: number; sample: boolean; state: HandoutState; grade?: number };
export type LibraryList = { rev: number; rows: LibraryRow[] };
export const libraryList = (lib: Library): LibraryList => ({
  rev: lib.rev,
  rows: lib.handouts
    .map((h) => {
      const { id, title, topic, language, fromMonths, toYears, reviewBy, n, sample } = { id: h.id, ...latest(h) };
      return { id, title, topic, language, fromMonths, toYears, reviewBy, n, sample, state: handoutState(h, today(), isDemoMode()), grade: readingGrade(latest(h)) };
    })
    .sort((a, b) => a.title.localeCompare(b.title)),
});
