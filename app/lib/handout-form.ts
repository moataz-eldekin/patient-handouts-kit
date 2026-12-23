/** The handout as the editor's form holds it: everything as typed text. */
import { inWords } from "./handouts";
import type { HandoutContent, Lang, Section } from "./types";

export type FormValue = { title: string; language: Lang; fromYears: string; fromMonths: string; toYears: string; topic: string; notFor: string; source: string; reviewBy: string; sample: boolean; sections: Section[] };
export const EMPTY: FormValue = { title: "", language: "en", fromYears: "18", fromMonths: "0", toYears: "", topic: "", notFor: "", source: "", reviewBy: "", sample: false, sections: [{ heading: "What it is", text: "" }, { heading: "What to do", text: "" }, { heading: "Call us if", text: "", help: true }, { heading: "Call 911 if", text: "", help: true }] };

export const toForm = (c: HandoutContent): FormValue => ({
  title: c.title, language: c.language, fromYears: String(Math.floor(c.fromMonths / 12)), fromMonths: String(c.fromMonths % 12), toYears: c.toYears === null ? "" : String(c.toYears),
  topic: c.topic, notFor: c.notFor.join("\n"), source: c.source, reviewBy: c.reviewBy, sample: c.sample, sections: c.sections,
});
const num = (t: string) => (/^\d{1,3}$/.test(t.trim()) ? Number(t.trim()) : NaN);
/** What is sent. Empty sections are left out. The server checks every field again. */
export const toContent = (f: FormValue): Omit<HandoutContent, "notFor"> & { notFor: string } => ({
  title: f.title, language: f.language, fromMonths: num(f.fromYears || "0") * 12 + num(f.fromMonths || "0"), toYears: f.toYears.trim() ? num(f.toYears) : null,
  topic: f.topic, notFor: f.notFor, source: f.source, reviewBy: f.reviewBy, sample: f.sample, sections: f.sections.filter((s) => s.heading.trim() && s.text.trim()),
});
/** The fields as words, for showing two versions side by side. */
export const formWords = (f: FormValue): Record<string, string> => {
  const c = toContent(f);
  return inWords({ ...c, notFor: f.notFor.split("\n").map((l) => l.trim()).filter(Boolean) });
};
/** Which form fields belong to which name in `formWords`. */
export const FIELDS: Record<string, (keyof FormValue)[]> = { Title: ["title"], Text: ["sections"], Language: ["language"], Ages: ["fromYears", "fromMonths", "toYears"], Topic: ["topic"], "Not for": ["notFor"], Source: ["source"], "Review date": ["reviewBy"], "Sample text": ["sample"] };
