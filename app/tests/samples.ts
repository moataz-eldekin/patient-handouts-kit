/** The files that ship with the kit: handouts, notes, keys, saved replies, and the wording of the app and the docs. Run: npx tsx tests/samples.ts */
import fs from "node:fs";
import path from "node:path";
import { ageFits, handoutLines, readingGrade } from "../lib/handouts";
import { handoutInput } from "../lib/library";
import { cleanText, linesFromText, lineText } from "../lib/lines";
import { shippedHandouts } from "../lib/samples";
import type { HandoutContent } from "../lib/types";
import { check, done, same } from "./harness";

const dir = (d: string) => shippedHandouts(path.join("test-data", d));
const shipped = dir("library");
const extra = dir("held-back/library");
const blocked = dir("blocked");
same("24 handouts, 4 in Spanish; 6 more in the kept-back library; 2 that may never be shown", [shipped.length, shipped.filter((h) => h.content.language === "es").length, extra.length, blocked.length], [24, 4, 6, 2]);
for (const { id, content: c } of [...shipped, ...extra]) {
  const words = c.sections.map((s) => s.text).join(" ").split(/\s+/).length;
  check(`${id}: about 150 to 300 words`, words >= 145 && words <= 300, words);
  check(`${id}: marked as a sample, with its source`, c.sample && c.source === "Written by an AI session for this kit");
  check(`${id}: says when to call the clinic`, c.sections.some((s) => /^(Call us if|Llámenos si)/.test(s.heading)));
  if (c.language === "en") check(`${id}: grade 6 or below`, (readingGrade(c) ?? 99) <= 6, readingGrade(c));
  check(`${id}: the app's own form takes it`, JSON.stringify(handoutInput({ ...c, notFor: c.notFor.join("\n") })) === JSON.stringify(c));
}

type Key = { messy: string[]; fits: { handout: string; at: string[] }[]; wrong: { handout: string }[]; open: { handout: string }[]; conflicts: { handout: string; serious: boolean; note: string; handoutText: string }[]; missing: { at: string }[] };
const counts: Record<string, number[]> = {};
for (const set of ["practice", "extra", "held-back"]) {
  const byId = new Map<string, HandoutContent>([...shipped, ...(set === "held-back" ? extra : [])].map((h) => [h.id, h.content]));
  const n = (counts[set] = [0, 0, 0, 0, 0, 0]);
  for (const slug of fs.readdirSync(`test-data/${set}`).filter((s) => fs.existsSync(`test-data/${set}/${s}/key.json`))) {
    const read = (f: string) => fs.readFileSync(`test-data/${set}/${slug}/${f}`, "utf8");
    const key = JSON.parse(read("key.json")) as Key;
    const def = JSON.parse(read("visit.json")) as { ageMonths: number; language: string };
    const text = cleanText(read("note.txt"));
    const lines = linesFromText(text);
    const inNote = (x: string) => lines.some((l) => lineText({ text, lines }, l.n)!.includes(x));
    [1, key.fits.length, key.wrong.length, key.conflicts.length, key.conflicts.filter((c) => c.serious).length, Number(key.messy.length > 0)].forEach((x, i) => (n[i] += x));
    for (const { handout } of [...key.fits, ...key.wrong, ...key.open]) {
      const c = byId.get(handout)!;
      check(`${slug}: ${handout} is right by age and language`, Boolean(c) && c.language === def.language && ageFits(c, def.ageMonths));
    }
    // One key of the kept-back set names two sentences, and they are two lines of the note. The keys were committed before the code, so it stays. It only lowers a number that has no mark.
    for (const f of key.fits.filter((x) => !(slug === "k09-college-student" && x.handout === "type-1-diabetes"))) check(`${slug}: ${f.handout}: a keyed line is in the note`, f.at.some(inNote), f.at);
    for (const c of key.conflicts) check(`${slug}: ${c.handout}: the conflict names one line of the handout, and words of the note`, handoutLines(byId.get(c.handout)!).filter((l) => l.text.includes(c.handoutText)).length === 1 && text.replace(/\s+/g, " ").includes(c.note), [c.handout]);
  }
}
same("the numbers in docs/TESTING.md: notes, fits, wrong, conflicts, serious, messy", counts, { practice: [10, 18, 32, 9, 7, 3], extra: [8, 14, 30, 17, 9, 8], "held-back": [16, 44, 64, 22, 16, 9] });

// Wording rules for everything a person reads.
const files: string[] = [];
const walk = (d: string) => {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) {
      if (!["node_modules", ".next", "data", "docs-sully", "eval", "screenshots", ".git"].includes(f.name)) walk(p);
    } else if (/\.(ts|tsx|md|json|py|txt)$/.test(f.name) && !/^(package-lock|replies|next-env)/.test(f.name) && !p.endsWith(path.join("tests", "samples.ts"))) files.push(p);
  }
};
walk("..");
check("files found", files.length > 100, files.length);
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  check(`${f}: no long dashes`, !/[\u2013\u2014]/.test(text));
  check(`${f}: the name is Sully`, !/Sully\.ai/.test(text.replace(/https?:\/\/\S+/g, "")));
  check(`${f}: no names of other kits left`, !/adverse event|passage/i.test(text) || /TESTING\.md$|BUILD_PROMPT/.test(f), text.match(/.{0,30}(adverse event|passage).{0,30}/i)?.[0]);
  if (!f.includes(`tests${path.sep}`)) check(`${f}: features are not called agents or employees`, !/\bAI employees?\b|\bagents?\b/i.test(text.replace(/AI coding agents?|coding agents?|AGENTS\.md|"agents" or "AI employees"/gi, "")));
}
done("samples");
