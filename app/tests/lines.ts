/** Notes to lines, files, reading level, age and language. Run: npx tsx tests/lines.ts */
import fs from "node:fs";
import { agesText, ageFits, handoutLines, isLang, readingGrade, syllables, whyNot } from "../lib/handouts";
import { cleanText, linesFromText, lineText } from "../lib/lines";
import { readPdf, readText } from "../lib/upload";
import { handout, content, version } from "./fixtures";
import { check, done, same } from "./harness";

const texts = (t: string) => {
  const text = cleanText(t);
  const lines = linesFromText(text);
  return lines.map((l) => lineText({ text, lines }, l.n));
};
async function main() {
  same("one sentence is one line", texts("She fell. It hurts.\nNo fever."), ["She fell.", "It hurts.", "No fever."]);
  same("a dose is not a sentence end", texts("Take 2.5 mg. Then rest."), ["Take 2.5 mg.", "Then rest."]);
  same("dictated text without full stops keeps its lines", texts("he takes warfarin\nhis copd is the same\nno fever"), ["he takes warfarin", "his copd is the same", "no fever"]);
  same("a sentence that was wrapped stays together", texts("The patient has had pain in the lower back for three days after moving\nheavy boxes at home."), ["The patient has had pain in the lower back for three days after moving heavy boxes at home."]);
  same("a short line before a full one is its own line", texts("plan\nthe patient has had pain in the lower back for three days after moving boxes at home."), ["plan", "the patient has had pain in the lower back for three days after moving boxes at home."]);
  for (const dir of ["practice", "extra", "held-back"]) for (const slug of fs.readdirSync(`test-data/${dir}`).filter((d) => fs.existsSync(`test-data/${dir}/${d}/note.txt`))) {
    const text = cleanText(fs.readFileSync(`test-data/${dir}/${slug}/note.txt`, "utf8"));
    const lines = linesFromText(text);
    check(`${slug}: every letter is in exactly one line`, lines.map((l) => text.slice(l.from, l.to)).join("").replace(/\s/g, "") === text.replace(/\s/g, ""));
  }

  // Files.
  same("UTF-8", readText(Buffer.from("Fiebre: 39 °C, niño")), { text: "Fiebre: 39 °C, niño" });
  same("UTF-16 with its mark", readText(Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("niño", "utf16le")])), { text: "niño" });
  check("Windows-1252 is refused, and no letter is guessed", "problem" in readText(Buffer.from([0x6e, 0x69, 0xf1, 0x6f])));
  check("a broken PDF is refused", "problem" in (await readPdf(Buffer.from("%PDF-1.4 nothing"))));

  // Age: "to 17 years" is true until the 18th birthday.
  const child = { fromMonths: 3, toYears: 17 };
  same("ages", [2, 3, 17 * 12 + 11, 18 * 12].map((m) => ageFits(child, m)), [false, true, true, false]);
  same("ages in words", [agesText(child), agesText({ fromMonths: 216, toYears: null }), agesText({ fromMonths: 0, toYears: null })], ["ages 3 months to 17 years", "ages 18 and older", "all ages"]);
  const w = { day: "2026-12-23", demo: false };
  const adult = { ageMonths: 400, language: "en" as const };
  same("it can be given", whyNot(handout("a"), 1, adult, w), []);
  const no = (name: string, h: Parameters<typeof whyNot>[0], n: number, p: Parameters<typeof whyNot>[2], word: string, where = w) => check(name, whyNot(h, n, p, where).some((x) => x.includes(word)), whyNot(h, n, p, where));
  no("not in the library", undefined, 1, adult, "not in the library");
  no("not approved", handout("a", { approved: undefined }), 1, adult, "not approved");
  no("approved only by demo mode, with keys", handout("a", { approved: { by: "Demo", at: "", demo: true } }), 1, adult, "not approved");
  same("approved by demo mode, in demo mode", whyNot(handout("a", { approved: { by: "Demo", at: "", demo: true } }), 1, adult, { ...w, demo: true }), []);
  no("past its review date", handout("a", { reviewBy: "2026-12-22" }), 1, adult, "past its review date");
  same("the review date itself still counts", whyNot(handout("a", { reviewBy: "2026-12-23" }), 1, adult, w), []);
  no("another language", handout("a", { language: "es" }), 1, adult, "Spanish");
  no("another age", handout("a", { toYears: 12 }), 1, adult, "ages 10 to 12 years");
  no("a newer version", { id: "a", versions: [version(), version({ n: 2 })], log: [] }, 1, adult, "now version 2");
  no("a newer version that waits: the old one does not count", { id: "a", versions: [version(), version({ n: 2, approved: undefined })], log: [] }, 1, adult, "Version 2 is not approved");
  check("keys of every object are no language", !isLang("constructor") && !isLang("__proto__") && isLang("es"));

  same("the lines of a handout, with the not-for notes at the end", handoutLines(content()).map((l) => `${l.n} ${l.heading}: ${l.text}`), ["1 What to do: Rest the ankle.", "2 What to do: Take ibuprofen with food.", "3 Call us if: It gets worse.", "4 Not for: A broken ankle"]);
  same("syllables", ["water", "ibuprofen", "take", "the", "pressure"].map(syllables), [2, 4, 1, 1, 2]);
  const easy = readingGrade(content({ sections: [{ heading: "x", text: "Rest your leg.\nDrink a lot.\nCall us if it hurts." }] }))!;
  const hard = readingGrade(content({ sections: [{ heading: "x", text: "Discontinue anticoagulation approximately forty-eight hours preceding the gastrointestinal endoscopy procedure unless otherwise instructed." }] }))!;
  check("easy text has a low grade, hard text a high one", easy < 3 && hard > 12, [easy, hard]);
  same("no grade for Spanish, and none for an empty text", [readingGrade(content({ language: "es" })), readingGrade(content({ sections: [{ heading: "x", text: "" }] }))], [undefined, undefined]);
  done("lines");
}
void main();
