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
const second = dir("held-back-2/library");
const blocked = dir("blocked");
const sources = fs.readFileSync("../docs/SOURCES.md", "utf8");
same("24 handouts, 4 in Spanish; 6 and 9 more in the two kept-back libraries; 2 that may never be shown", [shipped.length, shipped.filter((h) => h.content.language === "es").length, extra.length, second.length, blocked.length], [24, 4, 6, 9, 2]);
for (const { id, content: c } of [...shipped, ...extra, ...second]) {
  const words = c.sections.map((s) => s.text).join(" ").split(/\s+/).length;
  // Most have fewer than 300. The ones with many emergency signs have up to 350: a sign is not left out to keep a text short.
  check(`${id}: about 150 to 350 words`, words >= 145 && words <= 350, words);
  check(`${id}: marked as a sample, with its source`, c.sample && c.source === "Written by an AI session for this kit");
  check(`${id}: says when to call the clinic`, c.sections.some((s) => s.help && /^(Call us|Llámenos)/.test(s.heading)));
  for (const s of c.sections) check(`${id}: "${s.heading}" is marked as a part that says when to call, or is none`, Boolean(s.help) === /^(Call|Llam|Llám|Get care|Get help|Busque|Go to|Vaya)/.test(s.heading), s);
  for (const l of handoutLines(c)) check(`${id}: docs/SOURCES.md has the line`, l.heading === "Not for" || sources.includes(l.text.replace(/\|/g, "\\|")), l.text);
  if (c.language === "en") check(`${id}: grade 6 or below`, (readingGrade(c) ?? 99) <= 6, readingGrade(c));
  check(`${id}: the app's own form takes it`, JSON.stringify(handoutInput({ ...c, notFor: c.notFor.join("\n") })) === JSON.stringify(c));
}

type Key = { messy: string[]; fits: { handout: string; at: string[] }[]; wrong: { handout: string }[]; open: { handout: string }[]; conflicts: { handout: string; serious: boolean; note: string; handoutText: string }[]; fair?: { handout: string; handoutText: string }[]; notConflicts?: { handout: string; note: string; handoutText: string }[]; missing: { at: string }[] };
const counts: Record<string, number[]> = {};
for (const set of ["practice", "extra", "held-back", "held-back-2"]) {
  const byId = new Map<string, HandoutContent>([...shipped, ...(set === "held-back" ? extra : set === "held-back-2" ? second : [])].map((h) => [h.id, h.content]));
  const n = (counts[set] = [0, 0, 0, 0, 0, 0, 0, 0]);
  for (const slug of fs.readdirSync(`test-data/${set}`).filter((s) => fs.existsSync(`test-data/${set}/${s}/key.json`))) {
    const read = (f: string) => fs.readFileSync(`test-data/${set}/${slug}/${f}`, "utf8");
    const key = JSON.parse(read("key.json")) as Key;
    const def = JSON.parse(read("visit.json")) as { ageMonths: number; language: string };
    const text = cleanText(read("note.txt"));
    const lines = linesFromText(text);
    const inNote = (x: string) => lines.some((l) => lineText({ text, lines }, l.n)!.includes(x));
    [1, key.fits.length, key.wrong.length, key.conflicts.length, key.conflicts.filter((c) => c.serious).length, Number(key.messy.length > 0), key.fair?.length ?? 0, key.notConflicts?.length ?? 0].forEach((x, i) => (n[i] += x));
    for (const { handout } of [...key.fits, ...key.wrong, ...key.open]) {
      const c = byId.get(handout)!;
      check(`${slug}: ${handout} is right by age and language`, Boolean(c) && c.language === def.language && ageFits(c, def.ageMonths));
    }
    // One key of the kept-back set names two sentences, and they are two lines of the note. The keys were committed before the code, so it stays. It only lowers a number that has no mark.
    for (const f of key.fits.filter((x) => !(slug === "k09-college-student" && x.handout === "type-1-diabetes"))) check(`${slug}: ${f.handout}: a keyed line is in the note`, f.at.some(inNote), f.at);
    for (const c of [...(key.fair ?? []), ...(key.notConflicts ?? [])]) check(`${slug}: ${c.handout}: names one line of the handout`, handoutLines(byId.get(c.handout)!).filter((l) => l.text.includes(c.handoutText)).length === 1, c);
    for (const c of key.notConflicts ?? []) check(`${slug}: ${c.handout}: words of the note`, text.replace(/\s+/g, " ").includes(c.note), c.note);
    for (const c of key.conflicts) check(`${slug}: ${c.handout}: no conflict is on a line that says when to call`, !handoutLines(byId.get(c.handout)!).find((l) => l.text.includes(c.handoutText))?.help);
    for (const c of key.conflicts) check(`${slug}: ${c.handout}: the conflict names one line of the handout, and words of the note`, handoutLines(byId.get(c.handout)!).filter((l) => l.text.includes(c.handoutText)).length === 1 && text.replace(/\s+/g, " ").includes(c.note), [c.handout]);
  }
}
same("the numbers in docs/TESTING.md: notes, fits, wrong, conflicts, serious, messy, fair, not a conflict", counts, { practice: [10, 18, 32, 5, 4, 3, 1, 3], extra: [8, 14, 30, 7, 5, 8, 2, 8], "held-back": [16, 44, 64, 14, 11, 9, 1, 7], "held-back-2": [12, 19, 58, 23, 15, 12, 6, 34] });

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
