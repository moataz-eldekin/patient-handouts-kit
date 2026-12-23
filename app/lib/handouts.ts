/**
 * What plain code knows about a handout: its lines, who it is for, if it may be used, and how hard it is to read.
 * Shared by the server and the browser.
 */
import type { Handout, HandoutContent, HandoutLine, HandoutVersion, Lang, Library } from "./types";

export const LANGS: Record<Lang, string> = { en: "English", es: "Spanish" };
export const isLang = (v: unknown): v is Lang => typeof v === "string" && Object.hasOwn(LANGS, v);
export const SAMPLE_LABEL = "Sample text, not reviewed by a clinician";
export const NOT_FOR = "Not for";

/** Every line of a handout, numbered. The "not for" notes come last. */
export function handoutLines(c: Pick<HandoutContent, "sections" | "notFor">): HandoutLine[] {
  const all = [...c.sections.flatMap((s) => bodyLines(s.text).map((text) => ({ heading: s.heading, text, ...(s.help ? { help: true as const } : {}) }))), ...c.notFor.map((text) => ({ heading: NOT_FOR, text }))];
  return all.map((l, i) => ({ n: i + 1, ...l }));
}
export const bodyLines = (text: string): string[] => text.split("\n").map((l) => l.trim()).filter(Boolean);

// ---------- Age ----------

export function ageText(months: number): string {
  if (months < 24) return `${months} month${months === 1 ? "" : "s"}`;
  return `${Math.floor(months / 12)} years`;
}
export function agesText(c: Pick<HandoutContent, "fromMonths" | "toYears">): string {
  const from = c.fromMonths % 12 ? ageText(c.fromMonths) : `${c.fromMonths / 12}`;
  if (c.toYears === null) return c.fromMonths === 0 ? "all ages" : `ages ${from} and older`;
  return `ages ${from} to ${c.toYears} years`;
}
/** `toYears` counts to the day before the next birthday: "to 17 years" is true for a person of 17 years and 11 months. */
export const ageFits = (c: Pick<HandoutContent, "fromMonths" | "toYears">, months: number): boolean => months >= c.fromMonths && (c.toYears === null || months < (c.toYears + 1) * 12);

// ---------- May it be used? ----------

/** A sample that demo mode approved counts only in demo mode. */
export const isApproved = (v: HandoutVersion, demo: boolean): boolean => Boolean(v.approved) && (demo || !v.approved!.demo);
export const latest = (h: Handout): HandoutVersion => h.versions[h.versions.length - 1];
export type HandoutState = "approved" | "waiting" | "expired";
/** Only the newest version counts. While it waits for approval, no older version may be suggested or given. */
export function handoutState(h: Handout, day: string, demo: boolean): HandoutState {
  const v = latest(h);
  return !isApproved(v, demo) ? "waiting" : v.reviewBy < day ? "expired" : "approved";
}
export const STATE_LABELS: Record<HandoutState, string> = { approved: "Approved", waiting: "Needs approval", expired: "Past its review date" };

export type Where = { day: string; demo: boolean };
export const usable = (lib: Library, w: Where): Handout[] => lib.handouts.filter((h) => handoutState(h, w.day, w.demo) === "approved");
export const findHandout = (lib: Library, id: string): Handout | undefined => lib.handouts.find((h) => h.id === id);

type Patient = { ageMonths: number; language: Lang };
/** The language and the age, checked by code. */
export function wrongPatient(c: HandoutContent, patient: Patient): string[] {
  const why: string[] = [];
  if (c.language !== patient.language) why.push(`It is in ${LANGS[c.language]}. The patient's language is ${LANGS[patient.language]}.`);
  if (!ageFits(c, patient.ageMonths)) why.push(`It is for ${agesText(c)}. The patient is ${ageText(patient.ageMonths)} old.`);
  return why;
}
/** Why this version cannot be given to this patient. Empty: it can. Exact checks only. */
export function whyNot(h: Handout | undefined, n: number | undefined, patient: Patient, w: Where): string[] {
  if (!h) return ["This handout is not in the library any more."];
  const v = latest(h);
  const why: string[] = [];
  if (!isApproved(v, w.demo)) why.push(`Version ${v.n} is not approved.`);
  else if (n !== undefined && v.n !== n) why.push(`It is now version ${v.n}. This page is about version ${n}.`);
  if (v.reviewBy < w.day) why.push(`It is past its review date (${v.reviewBy}).`);
  return [...why, ...wrongPatient(v, patient)];
}

// ---------- Reading level ----------

export const AIM = "Aim for grade 6 or below.";

/** Syllables of an English word, by its groups of vowels. Close enough for a hint. */
export function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  const cut = w.replace(/(?:[^laeiouy]es|[^tdaeiouy]ed|[^laeiouy]e)$/, (m) => m[0]);
  return Math.max(1, cut.match(/[aeiouy]{1,2}/g)?.length ?? 1);
}

/** Flesch-Kincaid grade. English only: the formula is not made for Spanish. Every line counts as at least one sentence. */
export function readingGrade(c: Pick<HandoutContent, "sections" | "language">): number | undefined {
  if (c.language !== "en") return undefined;
  const lines = c.sections.flatMap((s) => bodyLines(s.text));
  const sentences = lines.flatMap((l) => l.split(/(?<=[.?!])\s+/)).filter((s) => /[a-z]/i.test(s));
  const words = sentences.flatMap((s) => s.match(/[A-Za-z][A-Za-z'-]*|\d[\d.,]*/g) ?? []);
  if (!words.length) return undefined;
  const beats = words.reduce((n, w) => n + (/^\d/.test(w) ? 1 : syllables(w)), 0);
  return Math.max(0, Math.round((0.39 * (words.length / sentences.length) + 11.8 * (beats / words.length) - 15.59) * 10) / 10);
}

// ---------- Two versions ----------

/** The content without who wrote it and when. */
export const contentOf = ({ title, language, fromMonths, toYears, topic, notFor, source, reviewBy, sample, sections }: HandoutContent): HandoutContent => ({ title, language, fromMonths, toYears, topic, notFor, source, reviewBy, sample, sections });
/** How a list of changes names the box "says when to call or get care". */
const HELP_MARK = " (when to call or get care)";
export const sectionsText = (s: Section[]): string => s.map((x) => `${x.heading}${x.help ? HELP_MARK : ""}\n${x.text}`).join("\n\n");
type Section = HandoutContent["sections"][number];
/** The fields of a handout in words, for showing what changed. */
export const inWords = (c: HandoutContent): Record<string, string> => ({
  Title: c.title,
  Text: sectionsText(c.sections),
  Language: LANGS[c.language],
  Ages: agesText(c),
  Topic: c.topic,
  "Not for": c.notFor.join("\n"),
  Source: c.source,
  "Review date": c.reviewBy,
  "Sample text": c.sample ? "Yes" : "No",
});
export function changesOf(before: HandoutContent, after: HandoutContent): { field: string; before: string; after: string }[] {
  const b = inWords(before);
  const a = inWords(after);
  return Object.keys(a).filter((k) => a[k] !== b[k]).map((k) => ({ field: k, before: b[k], after: a[k] }));
}
