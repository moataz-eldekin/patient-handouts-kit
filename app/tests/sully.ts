/** Whole runs against a made-up Sully on this computer: fetch is replaced, nothing is sent. Run: npx tsx tests/sully.ts */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Visit } from "../lib/types";
import { check, done, refused, same } from "./harness";
import { handout, makeVisit, nair } from "./fixtures";

type Reply = { status?: number; body?: unknown; finish?: string; down?: boolean };
let special: (kind: string, user: string) => Reply | undefined = () => undefined;
let sent: string[] = [];
const kindOf = (system: string) => (system.includes('"not_covered"') ? "topics" : system.includes('"problems"') ? "first" : system.includes('"entries"') ? "lines" : system.includes('"pairs"') ? "sort" : "second");
globalThis.fetch = (async (_url: string, init: RequestInit = {}) => {
  const [system, user] = (JSON.parse(String(init.body)) as { messages: { content: string }[] }).messages.map((m) => m.content);
  const kind = kindOf(system);
  sent.push(kind);
  const s = special(kind, user);
  if (s?.down) throw new Error("connection refused");
  if (s?.status) return new Response(JSON.stringify({ error: { code: "internal", message: "down" } }), { status: s.status });
  const handouts = Number(/The (\d+) handouts:/.exec(user)?.[1] ?? 0);
  const last = Number(/the last one is H(\d+):/.exec(user)?.[1] ?? 0);
  const pairs = (user.match(/^\d+\. H\d+, /gm) ?? []).length;
  const good: Record<string, unknown> = {
    first: { problems: [{ what: "sprain", status: "now", lines: ["N1"], handouts: [] }], handouts: Array.from({ length: handouts }, (_, i) => (user.includes(`H${i + 1}: Ankle`) ? [`H${i + 1}`, "now", ["N1"]] : user.includes(`H${i + 1}: Asthma`) ? [`H${i + 1}`, "not now", ["N3"]] : [`H${i + 1}`, "no", []])), last_line: "N3" },
    second: { status: user.includes('handout "Asthma"') ? "not now" : "now", lines: ["N1"], not_for: [], compared: [], conflicts: 0 },
    lines: { entries: Array.from({ length: last }, (_, i) => (i === 1 ? { line: "H2", note_says: "", note_lines: ["N2"], answer: "conflict" } : { line: `H${i + 1}`, note_says: "", note_lines: [], answer: "nothing" })), last_line: `H${last}` },
    sort: { pairs: Array.from({ length: pairs }, (_, i) => ({ pair: i + 1, ask_first: "no", note_orders: "x", answer: "against", about: "medicine", depends_on: "", depends_line: "" })) },
    topics: { not_covered: [["apixaban", 2]] },
  };
  const content = s?.body !== undefined ? (typeof s.body === "string" ? s.body : JSON.stringify(s.body)) : JSON.stringify(good[kind]);
  return new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason: s?.finish ?? "stop" }], usage: { prompt_tokens: 10, completion_tokens: 5 } }), { status: 200 });
}) as typeof fetch;

async function main() {
  const app = process.cwd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "patient-handouts-test-"));
  fs.symlinkSync(path.join(app, "test-data"), path.join(tmp, "test-data"));
  process.chdir(tmp);
  Object.assign(process.env, { SULLY_API_KEY: "test", SULLY_ACCOUNT_ID: "test", SULLY_API_BASE_URL: "http://127.0.0.1:1" });
  const error = console.error;
  console.error = () => undefined;
  const store = await import("../lib/store");
  const { addByHand, beginCompare, beginRun, runCompare, runVisit, askAgain, setPatient, where } = await import("../lib/pipeline");
  const { buildView } = await import("../lib/view");
  const { savedM1Call, m1Request } = await import("../lib/sully");
  await store.updateLibrary((lib) => void (lib.handouts = [handout("ankle"), handout("asthma", { title: "Asthma" }), handout("fever", { title: "Fever" }), handout("child", { title: "Ankle, child", toYears: 12 }), handout("late", { title: "Ankle, old", reviewBy: "2020-01-01" }), handout("open", { title: "Ankle, new", approved: undefined })]));

  let k = 0;
  const view = async (id: string) => buildView((await store.getVisit(id))!, await store.getLibrary(), where(), { canEdit: true, calls: true });
  async function start(m: typeof special, over: Partial<Visit> = {}) {
    special = m;
    sent = [];
    const v = makeVisit({ id: `t${++k}`, readWith: [], ...over });
    const run = beginRun(v);
    await store.addVisit(v);
    await runVisit(v.id, run);
    return view(v.id);
  }
  let v = await start(() => undefined);
  same("the requests: one list, topics, two handouts in full, one line by line, and its pair sorted", [...sent].sort(), ["first", "lines", "second", "second", "sort", "topics"]);
  same("what M1 found in the note is on the page", v.found.map((f) => f.lines.map((l) => l.text)), [["She rolled her ankle."]]);
  same("one card with a conflict that only the third reading found, one named as past, one for another age", [v.cards.map((c) => [c.handout, c.kind, c.conflicts.length]), v.notNow.map((x) => x.handout), v.excluded.map((x) => x.handout)], [[["ankle", "fits", 1]], ["asthma"], ["child"]]);
  same("not approved and past its date were never sent", (await store.getVisit("t1"))!.readWith.map((r) => r.id), ["ankle", "asthma", "child", "fever"]);
  same("a topic without a handout", v.topics.map((t) => t.words), ["apixaban"]);
  check("not confused with nothing, and a draft", !v.notChecked && !v.unread.length && v.state === "draft");
  check("every call is recorded with its cost, and no key is in it", v.calls.length === 6 && v.calls.every((c) => c.cost! > 0) && !JSON.stringify(v.calls).includes('"test"'));

  const failures: [string, Reply][] = [["500", { status: 500 }], ["429", { status: 429 }], ["401", { status: 401 }], ["no answer", { down: true }], ["cut off", { finish: "length" }], ["not JSON", { body: "No handout fits." }], ["empty", { body: "" }], ["the wrong shape", { body: { found: "no" } }]];
  for (const [name, r] of failures) {
    v = await start((kind) => (kind === "first" ? r : undefined));
    check(`first reading, ${name}: not checked, never "no handout fits", and sent one time`, v.notChecked!.startsWith("Not checked, a person must read it") && !v.cards.length && v.unread.length === 3 && sent.filter((x) => x === "first").length === 1, [v.notChecked, v.unread, sent]);
    v = await start((kind, user) => (kind === "second" && user.includes('handout "Ankle') ? r : undefined));
    check(`second reading, ${name}: a card that says not checked, and needs a person`, v.cards.length === 1 && v.cards[0].kind === "not_checked" && v.cards[0].needsConfirm && Boolean(v.cards[0].problem) && sent.filter((x) => x === "second").length === 2, v.cards);
    v = await start((kind) => (kind === "lines" ? r : undefined));
    check(`third reading, ${name}: the same`, v.cards.length === 1 && v.cards[0].kind === "not_checked" && v.cards[0].needsConfirm, v.cards);
    v = await start((kind) => (kind === "sort" ? r : undefined));
    check(`fourth reading, ${name}: the conflict stays a strong flag that needs the tick`, v.cards[0].kind === "fits" && v.cards[0].conflicts.length === 1 && v.cards[0].needsConfirm && !v.cards[0].quiet.length, v.cards);
    v = await start((kind) => (kind === "topics" ? r : undefined));
    check(`topics, ${name}: the page says so, and the cards are fine`, Boolean(v.topicsProblem) && !v.topics.length && v.cards[0].kind === "fits", v.topicsProblem);
  }
  v = await start((kind) => (kind === "first" ? { body: { problems: [{ what: "sprain", status: "now", lines: ["N1"], handouts: ["H1"] }], handouts: [["H1", "now", ["N1"]], ["H2", "no", []]], last_line: "N3" } } : undefined));
  check("some answers are missing: the good ones stay, the others are named", v.cards.length === 1 && v.unread.includes("Fever") && Boolean(v.notChecked), v.unread);

  v = await start((kind) => (kind === "first" ? { body: { problems: [{ what: "sprain", status: "now", lines: ["N1"], handouts: ["H1"] }], handouts: [["H1", "no", []], ["H2", "no", []], ["H3", "no", []], ["H4", "no", []]], last_line: "N3" } } : undefined));
  check("the problem is there and its handout is \"no\": not shown as nothing found", v.notChecked!.includes("contradicts itself") && v.unread.join() === "Ankle sprain", [v.notChecked, v.unread]);

  // The age is changed while M1 reads.
  const slow = makeVisit({ id: "slow", readWith: [] });
  const slowRun = beginRun(slow);
  await store.addVisit(slow);
  let changed: Promise<unknown> | undefined;
  special = () => void (changed ??= store.updateVisit("slow", (x) => setPatient(x, { ageMonths: 300, language: "en", rev: 0 }, nair)));
  await runVisit("slow", slowRun);
  await changed;
  check("the age changed while M1 read the note: the page says so", Boolean((await view("slow")).stale?.includes("changed after M1 read the note")), (await view("slow")).stale);

  // One handout by hand, and then compared.
  special = (kind) => (kind === "first" ? { body: { problems: [{ what: "sprain", status: "now", lines: ["N1"], handouts: [] }], handouts: [["H1", "no", []], ["H2", "no", []], ["H3", "no", []], ["H4", "no", []]], last_line: "N3" } } : undefined);
  v = await start(special);
  same("no card", [v.cards.length, v.notChecked], [0, undefined]);
  await store.updateVisit(v.id, (x, lib) => addByHand(x, lib, "ankle", nair));
  const compare = async (m: typeof special) => {
    special = m;
    sent = [];
    let work = "";
    await store.updateVisit(v.id, (x, lib) => void (work = beginCompare(x, lib, "ankle", nair)));
    await runCompare(v.id, "ankle", work);
    return (await view(v.id)).cards[0];
  };
  let one = await compare(() => ({ status: 500 }));
  check("compare fails: still not compared, and it says why", one.notCompared && Boolean(one.problem) && one.needsConfirm && sent.length === 1, one);
  one = await compare(() => undefined);
  check("compared: the flag is there", !one.notCompared && one.kind === "by_hand" && one.conflicts.length === 1 && sent.join() === "second,lines,sort", [one, sent]);

  // A person asks again.
  special = () => undefined;
  sent = [];
  let run = "";
  await store.updateVisit(v.id, (x) => void (run = askAgain(x, nair)));
  await refused("ask again while M1 reads", 409, () => store.updateVisit(v.id, (x) => void askAgain(x, nair)));
  await runVisit(v.id, run);
  v = await view(v.id);
  check("asked again: checked now", !v.notChecked && !v.unread.length && v.cards.length === 1 && sent.length === 6);

  // A visit that is deleted while M1 reads, and a library with nothing in it.
  const gone = makeVisit({ id: "gone" });
  const goneRun = beginRun(gone);
  await store.addVisit(gone);
  special = () => undefined;
  const going = runVisit("gone", goneRun);
  await store.deleteVisit("gone", () => undefined);
  await going;
  check("a deleted visit does not come back", (await store.getVisit("gone")) === undefined);
  await store.updateLibrary((lib) => void (lib.handouts = []));
  v = await start(() => undefined);
  check("an empty library: nothing is sent, and it says so", !sent.length && v.notChecked!.includes("nothing in the library"));
  // More handouts than one request takes.
  await store.updateLibrary((lib) => void (lib.handouts = Array.from({ length: 45 }, (_, i) => handout(`h${String(i).padStart(2, "0")}`, { title: i === 44 ? "Ankle" : `Topic ${i}` }))));
  v = await start(() => undefined);
  same("45 handouts: two lists, and the last one is found", [sent.filter((x) => x === "first").length, v.cards.map((c) => c.handout)], [2, ["h44"]]);

  const call = savedM1Call(m1Request("a", "b", 10), "x", "{}");
  check("a saved call costs nothing and says that it was saved", call.demo && !call.cost);
  console.error = error;
  fs.rmSync(tmp, { recursive: true });
  done("sully");
}
void main();
