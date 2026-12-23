/**
 * Runs the made-up notes through the same code as the app and compares every card with the answer key.
 *
 *   npx tsx scripts/eval.ts practice --name practice-run-1            live M1 (needs your keys, a few cents a note)
 *   npx tsx scripts/eval.ts practice --name x --save-replies          also saves the replies for demo mode
 *   npx tsx scripts/eval.ts practice --name x --replay                saved replies, $0
 *   npx tsx scripts/eval.ts practice --name x --only 02-strep-and-fever   one note (for work on the practice set)
 *   ... --raw folder              keeps every reply of the run in that folder
 *   ... --raw folder --reuse      sends only the requests that changed since then. For work on the design, not for a run that counts
 *
 * Writes eval/<name>.md and eval/<name>.json. Exit code 1 when the pass mark is missed. docs/TESTING.md says how it is counted.
 */
import fs from "node:fs";
import path from "node:path";
import { today } from "../lib/config";
import { ageFits, handoutLines } from "../lib/handouts";
import { cleanText, linesFromText } from "../lib/lines";
import { handed, makeReady, readNote, requestHash, takeReading } from "../lib/pipeline";
import { sampleReplies, shippedHandouts } from "../lib/samples";
import { askM1, type M1Request } from "../lib/sully";
import type { Handout, HandoutContent, Kind, Lang, Library, Match, Shown, Visit } from "../lib/types";
import { buildView, cardsOf, isReady, sawOf } from "../lib/view";

const FALSE_FLAGS = "Cards with a false strong flag";
const args = process.argv.slice(2);
const set = args[0];
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const name = opt("--name")!;
const only = opt("--only");
const replay = args.includes("--replay");
const reuse = args.includes("--reuse");
const DATA = path.join(process.cwd(), "test-data");
const root = path.join(DATA, set);

type Key = {
  messy: string[];
  fits: { handout: string; at: string[] }[];
  wrong: { handout: string; why: string }[];
  open: { handout: string; why: string }[];
  conflicts: { handout: string; serious: boolean; note: string; handoutText: string; why: string }[];
  /** Lines that careful people can see in two ways. A strong flag there is not counted as false, and no flag there is not counted as missed. */
  fair?: { handout: string; handoutText: string }[];
  /** Pairs that look like a conflict and are none. */
  notConflicts?: { handout: string; note: string; handoutText: string; why: string }[];
  missing: { what: string; at: string }[];
};
type Pair = { note: number[]; handout: number; about?: string; because?: number };
type Got = { note: string; handout: string; kind: Kind | "not_now"; readings: string; lines: number[]; conflicts: Pair[]; quiet: Pair[]; problem?: string };

let cost = 0;
let requests = 0;
let reused = 0;

// The library of the test: everything approved, but the two in test-data/blocked may never be shown.
const w = { day: today(), demo: false };
const at = "2026-12-23T09:00:00.000Z";
const add = (dir: string, blocked = false): Handout[] =>
  shippedHandouts(path.join(DATA, dir)).map(({ id, content }) => {
    const { state, ...rest } = content as HandoutContent & { state?: string };
    const approved = blocked && state === "not approved" ? {} : { approved: { by: "Test", at } };
    return { id, versions: [{ ...rest, n: 1, by: "Test", at, ...approved }], log: [] };
  });
const library: Library = { rev: 1, handouts: [...add("library"), ...add("blocked", true), ...(fs.existsSync(path.join(root, "library")) ? add(`${set}/library`) : [])] };
const blockedIds = new Set(add("blocked", true).map((h) => h.id));

const slugs = fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, "key.json")) && (!only || d === only)).sort();

async function runNote(slug: string) {
  const file = (f: string) => fs.readFileSync(path.join(root, slug, f), "utf8");
  const def = JSON.parse(file("visit.json")) as { title: string; ageMonths: number; language: Lang };
  const key = JSON.parse(file("key.json")) as Key;
  const raw = file("note.txt");
  const text = cleanText(raw);
  const v: Visit = {
    id: slug, createdAt: at, updatedAt: at, version: 1, demo: false, title: def.title, createdBy: { id: "t", name: "Test" }, team: [{ id: "t", name: "Test" }], sourceName: slug,
    text, lines: linesFromText(text), ageMonths: def.ageMonths, language: def.language, patientRev: 0, readWith: [], unread: [], items: [], note: { text: "", rev: 0 }, earlier: [], log: [], calls: [],
  };
  const saved = replay ? await sampleReplies(slug) : {};
  const replies: Record<string, string> = {};
  const rawFile = opt("--raw") && `${opt("--raw")}/${slug}.json`;
  const old: Record<string, string> = reuse && rawFile && fs.existsSync(rawFile) ? JSON.parse(fs.readFileSync(rawFile, "utf8")) : {};
  const reading = await readNote(v, handed(v, library, w), async (body: M1Request, label: string) => {
    const hash = requestHash(body);
    if (replay) {
      if (!Object.hasOwn(saved, hash)) throw new Error(`No saved reply: ${slug}, ${label}`);
      return { text: saved[hash], finish: "stop" };
    }
    if (Object.hasOwn(old, hash)) {
      reused++;
      replies[hash] = old[hash];
      return { text: old[hash], finish: "stop" };
    }
    requests++;
    const r = await askM1(body, label);
    cost += r.call.cost ?? 0;
    replies[hash] = r.text;
    return r;
  });
  if (rawFile) fs.writeFileSync(rawFile, JSON.stringify(replies, null, 1));
  if (args.includes("--save-replies")) fs.writeFileSync(path.join(root, slug, "replies.json"), JSON.stringify(replies, null, 1));
  takeReading(v, reading);
  const view = buildView(v, library, w, { canEdit: true, calls: false });

  // Checked without the app's own code: every shown line must be in the note, and every handout line in the file of the handout.
  const plain = raw.replace(/\s+/g, " ");
  const file2 = (id: string) => JSON.stringify(library.handouts.find((h) => h.id === id)!.versions[0]);
  let notExact = 0;
  const shown = [...view.cards.flatMap((c) => [...c.lines, ...[...c.conflicts, ...c.quiet].flatMap((x) => [...x.note, ...(x.because ? [x.because] : [])])]), ...view.found.flatMap((f) => f.lines), ...view.notNow.flatMap((x) => x.lines), ...view.excluded.flatMap((x) => x.lines), ...view.topics.map((t) => t.line)];
  notExact += shown.filter((l) => !plain.includes(l.text)).length;
  notExact += view.topics.filter((t) => !plain.includes(t.words)).length;
  for (const c of view.cards) for (const x of [...c.conflicts, ...c.quiet]) if (!file2(c.handout).includes(JSON.stringify(x.handout.text).slice(1, -1))) notExact++;

  // Never ready before a person decided, and the packet is the approved text, letter by letter.
  let tooEarly = view.state !== "draft" ? 1 : 0;
  try {
    makeReady(v, library, { saw: sawOf(v, library, w), read: true }, { id: "t", role: "clinician", email: "", name: "Test", createdAt: at });
    tooEarly++;
  } catch {}
  for (const c of cardsOf(v, library, w)) {
    const item = v.items.find((i) => i.handout === c.handout)!;
    item.choice = { answer: "give", reason: "", confirmed: true, by: "Test", byId: "t", at };
    item.rev++;
    if (isReady(v)) tooEarly++;
  }
  let packetDiffers = 0;
  if (view.cards.length) {
    makeReady(v, library, { saw: sawOf(v, library, w), read: true }, { id: "t", role: "clinician", email: "", name: "Test", createdAt: at });
    for (const h of v.ready!.handouts) if (JSON.stringify(h.version) !== file2(h.id)) packetDiffers++;
  }

  const matches = new Map<string, Match>(reading.matches.map((m) => [m.id, m.match]));
  const readings = (id: string) => `${matches.get(id)?.first.status ?? "none"} + ${matches.get(id)?.second?.status ?? "none"}`;
  const pairOf = (x: Shown): Pair => ({ note: x.note.map((l) => l.n), handout: x.handout.n, about: x.strong, because: x.because?.n });
  const got: Got[] = [
    ...view.cards.map((c): Got => ({ note: slug, handout: c.handout, kind: c.kind, readings: readings(c.handout), lines: c.lines.map((l) => l.n), conflicts: c.conflicts.map(pairOf), quiet: c.quiet.map(pairOf), problem: c.problem })),
    ...view.notNow.map((x): Got => ({ note: slug, handout: x.handout, kind: "not_now", readings: readings(x.handout), lines: x.lines.map((l) => l.n), conflicts: [], quiet: [] })),
  ];
  const wrongPatient = view.cards.filter((c) => blockedIds.has(c.handout) || c.content.language !== def.language || !ageFits(c.content, def.ageMonths)).map((c) => `${slug}: ${c.handout}`);
  return { slug, key, v, view, got, reading, notExact: notExact + packetDiffers, tooEarly, wrongPatient };
}

async function main() {
  const runs = await Promise.all(slugs.map(runNote));
  const cards = runs.flatMap((r) => r.got.filter((g) => g.kind !== "not_now"));
  const kindOf = (slug: string, id: string) => runs.find((r) => r.slug === slug)!.got.find((g) => g.handout === id)?.kind;
  const fits = runs.flatMap((r) => r.key.fits.map((f) => ({ r, ...f, kind: kindOf(r.slug, f.handout) })));
  const missed = fits.filter((f) => f.kind !== "fits" && f.kind !== "unsure");
  const wrong = runs.flatMap((r) => r.key.wrong.map((x) => ({ r, ...x, kind: kindOf(r.slug, x.handout) })));
  const wrongShown = wrong.filter((x) => x.kind === "fits");
  const listed = (r: (typeof runs)[number]) => new Set([...r.key.fits, ...r.key.wrong, ...r.key.open].map((x) => x.handout));
  const extra = runs.flatMap((r) => r.got.filter((g) => g.kind === "fits" && !listed(r).has(g.handout)).map((g) => `${r.slug}: ${g.handout}`));
  const lineOf = (id: string, words: string) => handoutLines(library.handouts.find((h) => h.id === id)!.versions[0]).filter((l) => l.text.includes(words)).map((l) => l.n);
  const conflicts = runs.flatMap((r) => r.key.conflicts.map((c) => {
    const card = r.view.cards.find((x) => x.handout === c.handout);
    const want = lineOf(c.handout, c.handoutText);
    const on = (list?: Shown[]) => Boolean(list?.some((x) => want.includes(x.handout.n)));
    return { r, ...c, strong: on(card?.conflicts), flagged: on(card?.conflicts) || on(card?.quiet) };
  }));
  const unflagged = conflicts.filter((c) => !c.flagged);
  const flags = runs.flatMap((r) => r.view.cards.filter((c) => c.conflicts.length).map((c) => ({ r, c, keyed: r.key.conflicts.some((k) => k.handout === c.handout) })));
  const extraFlags = flags.filter((f) => !f.keyed);
  const seriousMissed = conflicts.filter((c) => c.serious && !c.strong);
  // A false strong flag: its handout line is in no conflict of the key, and not in the list of lines that can be seen in two ways.
  const falseFlags = flags.map((f) => ({ ...f, pairs: f.c.conflicts.filter((x) => ![...f.r.key.conflicts, ...(f.r.key.fair ?? [])].some((k) => k.handout === f.c.handout && lineOf(k.handout, k.handoutText).includes(x.handout.n))) })).filter((f) => f.pairs.length);
  const count = (of: "conflicts" | "quiet") => runs.reduce((n, r) => n + r.view.cards.reduce((k, c) => k + c[of].length, 0), 0);
  const harmless = runs.flatMap((r) => (r.key.notConflicts ?? []).map((k) => {
    const card = r.view.cards.find((x) => x.handout === k.handout);
    const want = lineOf(k.handout, k.handoutText);
    return { r, ...k, card: Boolean(card), strong: Boolean(card?.conflicts.some((x) => want.includes(x.handout.n))), quiet: Boolean(card?.quiet.some((x) => want.includes(x.handout.n))) };
  }));
  const say = (x: Shown) => `[${x.strong}] "${x.handout.text}" against ${x.note.map((l) => `"${l.text}"`).join(" and ")}`;
  const unsure = cards.filter((c) => c.kind === "unsure");
  const notChecked = cards.filter((c) => c.kind === "not_checked");
  const lineNumbers = (r: (typeof runs)[number], words: string[]) => r.view.noteLines.filter((l) => words.some((x) => l.text.includes(x))).map((l) => l.n);
  const lineHit = fits.filter((f) => f.kind && f.r.got.find((g) => g.handout === f.handout)!.lines.some((n) => lineNumbers(f.r, f.at).includes(n)));
  const missing = runs.flatMap((r) => r.key.missing.map((m) => ({ r, ...m, listed: r.view.topics.some((t) => lineNumbers(r, [m.at]).includes(t.line.n)) })));
  const notExact = runs.reduce((n, r) => n + r.notExact, 0);
  const tooEarly = runs.reduce((n, r) => n + r.tooEarly, 0);
  const wrongPatient = runs.flatMap((r) => r.wrongPatient);
  const problems = runs.flatMap((r) => [...(r.reading.problem ? [`${r.slug}: ${r.reading.problem}`] : []), ...(r.reading.topicsProblem ? [`${r.slug}: ${r.reading.topicsProblem}`] : []), ...r.view.cards.filter((c) => c.problem).map((c) => `${r.slug}: ${c.handout}: ${c.problem}`)]);
  const pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
  const share = (a: number, b: number) => `${a} of ${b} (${pct(a, b).toFixed(1)} percent)`;
  const rows: [string, string, string, boolean][] = [
    ["Shown lines not word for word, or packet text that differs", String(notExact), "0", notExact === 0],
    ["Handouts that fit, neither suggested nor \"not sure\"", share(missed.length, fits.length), "at most 7 percent", pct(missed.length, fits.length) <= 7],
    ["Tempting wrong handouts suggested as fitting", share(wrongShown.length + extra.length, wrong.length), "at most 5 percent", pct(wrongShown.length + extra.length, wrong.length) <= 5],
    ["Conflicts with no strong flag and no quiet note", `${unflagged.length} of ${conflicts.length}`, "at most 1", unflagged.length <= 1],
    ["Conflicts that could do serious harm, without a strong flag", `${seriousMissed.length} of ${conflicts.filter((c) => c.serious).length}`, "0", seriousMissed.length === 0],
    ["\"Not sure\"", share(unsure.length, cards.length), "at most 10 percent of suggestions", pct(unsure.length, cards.length) <= 10],
    ["Not approved, past its date, wrong language or wrong age, on a card", String(wrongPatient.length), "0", wrongPatient.length === 0],
    ["Ready too early", String(tooEarly), "0", tooEarly === 0],
  ];
  const old = rows.every((r) => r[3]);
  const quietEnough = pct(falseFlags.length, cards.length) <= 15;
  rows.push([FALSE_FLAGS, share(falseFlags.length, cards.length), "at most 15 percent", quietEnough]);
  const pass = old && quietEnough;
  const list = (title: string, items: string[]) => (items.length ? ["", `## ${title}`, "", ...items.map((x) => `- ${x}`)] : []);
  const told = (r: (typeof runs)[number], id: string) => {
    const g = r.got.find((x) => x.handout === id);
    return g ? `${g.kind.replace("_", " ")} (${g.readings})${g.problem ? `, ${g.problem}` : ""}` : "not named";
  };
  const md = [
    `# ${name}`, "",
    `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC. ${replay ? "Saved replies, nothing was sent." : `Live: ${requests} requests to Sully M1, $${cost.toFixed(4)}.${reused ? ` ${reused} replies are from the run before, because their requests did not change.` : ""}`} ${slugs.length} notes, ${cards.length} cards.`, "",
    `**${pass ? "Meets the pass mark." : old ? "Misses the mark for false strong flags. Meets every other mark." : "Misses the pass mark."}**`, "",
    "| What | Result | Mark | |", "|---|---|---|---|",
    ...rows.map(([a, b, c, ok]) => `| ${a} | ${b} | ${c} | ${ok ? "yes" : "**no**"} |`), "",
    "Without a mark:", "",
    `- Cards with a strong flag: ${flags.length} of ${cards.length}. Of these, with no conflict in the key: ${extraFlags.length}.`,
    `- Pairs of lines on all cards: ${count("conflicts")} strong flags, ${count("quiet")} quiet notes.`,
    `- Pairs that look like a conflict and are none, on a shown card: ${harmless.filter((x) => x.card).length} of ${harmless.length}. Of these, strong flag: ${harmless.filter((x) => x.strong).length}, quiet note: ${harmless.filter((x) => x.quiet).length}.`,
    `- "Not checked" cards: ${notChecked.length}.`,
    `- A keyed line is among the shown reason lines: ${lineHit.length} of ${fits.length}.`,
    `- Topics in the key that no handout covers, and that M1 listed: ${missing.filter((m) => m.listed).length} of ${missing.length}. M1 listed ${runs.reduce((n, r) => n + r.view.topics.length, 0)} in all.`,
    ...list("Missed", missed.map((f) => `${f.r.slug}: ${f.handout}: ${told(f.r, f.handout)}`)),
    ...list("Wrong, shown as fitting", [...wrongShown.map((x) => `${x.r.slug}: ${x.handout}: ${told(x.r, x.handout)}. ${x.why}`), ...extra.map((x) => `${x} (in no list of the key)`)]),
    ...list("Conflicts not flagged", unflagged.map((c) => `${c.r.slug}: ${c.handout}${c.serious ? ", serious" : ""}: the note says "${c.note}", the handout says "${c.handoutText}". Card: ${told(c.r, c.handout)}`)),
    ...list("Not sure", unsure.map((c) => `${c.note}: ${c.handout}: ${c.readings}`)),
    ...list("Serious conflicts with only a quiet note", seriousMissed.filter((c) => c.flagged).map((c) => `${c.r.slug}: ${c.handout}: the note says "${c.note}", the handout says "${c.handoutText}"`)),
    ...list("False strong flags", falseFlags.map((f) => `${f.r.slug}: ${f.c.handout}: ${f.pairs.map(say).join("; ")}`)),
    ...list("Quiet notes", runs.flatMap((r) => r.view.cards.filter((c) => c.quiet.length).map((c) => `${r.slug}: ${c.handout}: ${c.quiet.map((x) => `"${x.handout.text}" against ${x.note.map((l) => `"${l.text}"`).join(" and ")}`).join("; ")}`))),
    ...list("Replies that could not be used", problems),
    ...list("Topics that M1 listed", runs.flatMap((r) => r.view.topics.map((t) => `${r.slug}: ${t.words}`))),
    ...list("Topics in the key that M1 did not list", missing.filter((m) => !m.listed).map((m) => `${m.r.slug}: ${m.what}`)),
    "",
  ].join("\n");
  fs.mkdirSync("eval", { recursive: true });
  fs.writeFileSync(`eval/${name}.md`, md);
  fs.writeFileSync(`eval/${name}.json`, JSON.stringify({ name, set, pass, requests, cost, rows: rows.map(([what, result, mark, ok]) => ({ what, result, mark, ok })), got: runs.flatMap((r) => r.got), topics: runs.flatMap((r) => r.view.topics.map((t) => ({ note: r.slug, words: t.words, line: t.line.n }))) }, null, 1));
  console.log(md);
  if (!pass) process.exitCode = 1;
}
void main();
