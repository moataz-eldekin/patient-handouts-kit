/**
 * What happens to a visit after it is added, and every change that a person can make to it.
 *
 *   M1 reads the note with the list of handouts -> M1 reads each possible one again with its full text -> a clinician decides
 *   on every card -> "Ready to give"
 *
 * A run is started once, by a person. It is never repeated on its own: when a request fails, the page says "Not checked, a person
 * must read it", and a person can read it or press the button to ask again.
 */
import { createHash, randomUUID } from "node:crypto";
import { isDemoMode, RUN_TIMEOUT_MS, today } from "./config";
import { toAppError } from "./errors";
import { ageText, contentOf, findHandout, LANGS, latest, usable, whyNot, wrongPatient, type Where } from "./handouts";
import { Refusal } from "./http";
import { bothConflicts, firstRequest, linesRequest, LIST_SIZE, readFirst, readLines, readSecond, readTopics, secondRequest, topicsRequest } from "./match";
import { CHANGED } from "./labels";
import { sampleReplies, shippedHandouts } from "./samples";
import { getVisit, updateVisit } from "./store";
import { askM1, savedM1Call, SullyError, type M1Request } from "./sully";
import type { ApiCall, AppError, Conflict, HandoutContent, Item, Lang, Library, Match, User, Visit } from "./types";
import { cardOf, cardsOf, isReady, sawOf, seal } from "./view";

export const refuse = (title: string, message: string, status = 409) => new Refusal(status, { title, message });
const log = (v: Visit, by: User, what: string) => void v.log.push({ at: new Date().toISOString(), by: by.name, byId: by.id, what });
export const where = (): Where => ({ day: today(), demo: isDemoMode() });

// ---------- The run ----------

/** True while a run is really going. A run that is too old has stopped, for example because the server was restarted. */
export function isRunning(v: Pick<Visit, "run">): boolean {
  return Boolean(v.run) && Date.now() - Date.parse(v.run!.startedAt) < RUN_TIMEOUT_MS;
}
/** The visit as it should be shown when its run has stopped halfway. */
export function withoutStoppedRun(v: Visit): Visit {
  if (!v.run || isRunning(v)) return v;
  return { ...v, run: undefined, problem: "The work stopped halfway. The server was probably restarted. You can ask M1 again." };
}

/** Marks the start of a run (inside the lock) and returns its id. */
export function beginRun(v: Visit): string {
  if (isRunning(v)) throw refuse("Still working", "M1 is reading this visit. Wait until it is done.");
  v.run = { id: randomUUID(), startedAt: new Date().toISOString() };
  v.error = undefined;
  return v.run.id;
}

export type Handed = { id: string; n: number; content: HandoutContent };
/**
 * The handouts that M1 gets: approved and in date, in a steady order. In demo mode a sample visit replays saved replies, and
 * those belong to the handouts as shipped. What was changed or added later is shown as "M1 has not seen it".
 */
export function handed(v: Pick<Visit, "sample">, lib: Library, w: Where): Handed[] {
  if (w.demo && v.sample) return shippedHandouts().map(({ id, content }) => ({ id, n: 1, content }));
  return usable(lib, w).map((h) => ({ id: h.id, n: latest(h).n, content: contentOf(latest(h)) })).sort((a, b) => (a.id < b.id ? -1 : 1));
}

type Reply = { text: string; finish: string; call?: ApiCall };
export type Ask = (body: M1Request, label: string) => Promise<Reply>;
/** One M1 answer, or why there is none. A failed request never fails the other ones. */
async function settle<T>(asked: Promise<Reply>, read: (r: Reply) => T): Promise<{ calls: ApiCall[]; result?: T; error?: AppError }> {
  try {
    const r = await asked;
    return { calls: r.call ? [r.call] : [], result: read(r) };
  } catch (err) {
    return { calls: err instanceof SullyError ? err.calls : [], error: toAppError(err) };
  }
}

export type NoteReading = Pick<Visit, "problem" | "unread" | "topics" | "topicsProblem" | "readWith"> & { matches: { id: string; match: Match }[]; calls: ApiCall[]; error?: AppError };
/** Both readings of one note. The app and the test script use this same function. */
export async function readNote(v: Pick<Visit, "text" | "lines" | "ageMonths" | "language">, list: Handed[], ask: Ask): Promise<NoteReading> {
  const out: NoteReading = { matches: [], unread: [], readWith: list.map(({ id, n }) => ({ id, n })), calls: [] };
  if (!list.length) return out;
  const parts: Handed[][] = [];
  for (let i = 0; i < list.length; i += LIST_SIZE) parts.push(list.slice(i, i + LIST_SIZE));

  const [firsts, topics] = await Promise.all([
    Promise.all(parts.map((p) => settle(ask(firstRequest(v, p.map((h) => h.content)), `First reading: the note and ${p.length} handouts`), ({ text, finish }) => readFirst(text, v, p.length, finish)))),
    settle(ask(topicsRequest(v, list.map((h) => h.content)), "What the library does not have"), ({ text, finish }) => readTopics(text, v, finish)),
  ]);
  out.calls.push(...firsts.flatMap((f) => f.calls), ...topics.calls);
  out.topics = topics.result;
  if (!topics.result) out.topicsProblem = `M1 did not say what your library does not have. ${topics.error?.title ?? "Its answer could not be used"}.`;

  const found: { h: Handed; first: Match["first"] }[] = [];
  const problems: string[] = [];
  firsts.forEach((f, i) => {
    const answers = f.result?.answers ?? parts[i].map(() => undefined);
    answers.forEach((a, k) => {
      if (a === undefined) out.unread.push(parts[i][k].id);
      else if (a !== "no") found.push({ h: parts[i][k], first: a });
    });
    if (f.error) problems.push(`M1 gave no answer. ${f.error.title}.`);
    else if (f.result?.problem) problems.push(f.result.problem);
  });
  out.problem = [...new Set(problems)].join(" ") || undefined;
  out.error = firsts.find((f) => f.error)?.error;

  out.matches = await Promise.all(
    found.map(async ({ h, first }) => {
      const match: Match = { n: h.n, first };
      // A handout in another language or for another age is never given, so M1 does not read it in full.
      if (wrongPatient(h.content, v).length) return { id: h.id, match };
      const s = await settle(ask(secondRequest(v, h.content), `Second reading: "${h.content.title}" with its full text`), ({ text, finish }) => readSecond(text, v, h.content, finish));
      out.calls.push(...s.calls);
      const failed = (x: { error?: AppError; result?: object }) => (x.result ? ("problem" in x.result ? String(x.result.problem) : undefined) : `M1 gave no answer. ${x.error?.title ?? "Something went wrong"}.`);
      match.problem = failed(s);
      if (match.problem) return { id: h.id, match };
      const second = s.result as NonNullable<Match["second"]>;
      // Two readings say that it is not for this patient now: nobody gets it, so its lines are not compared.
      if (first.status === "not_now" && second.status === "not_now") return { id: h.id, match: { ...match, second } };
      const l = await settle(ask(linesRequest(v, h.content), `Third reading: "${h.content.title}", line by line`), ({ text, finish }) => readLines(text, v, h.content, finish));
      out.calls.push(...l.calls);
      match.problem = failed(l);
      if (!match.problem) match.second = { ...second, conflicts: bothConflicts(second.conflicts, (l.result as { conflicts: Conflict[] }).conflicts) };
      return { id: h.id, match };
    }),
  );
  return out;
}

/** Runs both readings and saves the result in one step, and only when this is still the current run. */
export async function runVisit(id: string, runId: string): Promise<void> {
  const finish = (change: (v: Visit) => void) => updateVisit(id, change).catch(() => undefined); // the visit was deleted while the run was going
  try {
    const v = (await getVisit(id))!;
    const w = where();
    let list: Handed[] = [];
    await updateVisit(id, (_, lib) => void (list = handed(v, lib, w)));
    const saved = w.demo && v.sample ? await sampleReplies(v.sample) : undefined;
    const ask: Ask = async (body, label) => {
      if (!saved) return askM1(body, label);
      const reply = Object.hasOwn(saved, requestHash(body)) ? saved[requestHash(body)] : undefined;
      if (reply === undefined) throw new SullyError({ title: "No saved reply", message: "Demo mode uses saved replies, and there is none for this question. With your Sully keys, the app can ask M1." }, []);
      return { text: reply, finish: "stop", call: savedM1Call(body, label, reply) };
    };
    const reading = await readNote(v, list, ask);
    await finish((now) => {
      now.calls.push(...reading.calls); // what was sent is always recorded, also when the result comes too late
      if (now.run?.id !== runId) return;
      now.run = undefined;
      takeReading(now, reading);
    });
  } catch (err) {
    console.error(err);
    await finish((now) => {
      if (now.run?.id !== runId) return;
      now.run = undefined;
      now.problem = "The app could not finish the reading.";
      now.error = toAppError(err);
    });
  }
}
export const requestHash = (body: M1Request) => createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 24);

const conflictKeys = (i: Item) => (i.match?.second?.conflicts ?? []).map((c) => c.handoutLine);
/**
 * Puts a new reading in place of the old one. A choice stays only when M1 now says the same as before, or less of a warning:
 * the same version, the same two answers, and no new conflict. In every other case it goes back to "to decide", and its reason stays.
 */
export function takeReading(v: Visit, r: NoteReading): void {
  const before = new Map(v.items.map((i) => [i.handout, i]));
  const patientChanged = Boolean(v.stale);
  Object.assign(v, { problem: r.problem, unread: r.unread, topics: r.topics, topicsProblem: r.topicsProblem, readWith: r.readWith, stale: undefined, error: r.error });
  const items = r.matches.map(({ id, match }): Item => {
    const old = before.get(id);
    before.delete(id);
    if (!old) return { handout: id, n: match.n, match, rev: 0 };
    const next: Item = { ...old, n: match.n, match, byHand: old.n === match.n ? old.byHand : undefined, rev: old.rev + 1 };
    const said = (i: Item) => [i.n, i.match?.first.status, i.match?.second?.status, Boolean(i.match?.second)].join();
    const keeps = !patientChanged && old.choice && said(old) === said(next) && conflictKeys(next).every((x) => conflictKeys(old).includes(x));
    if (old.choice && !keeps) dropChoice(v, next, "M1 read it again and gave another answer");
    return next;
  });
  // What M1 does not name any more stays only when a clinician added it or gives it. It then counts as added by hand.
  for (const old of before.values()) {
    if (old.byHand || old.choice?.answer === "give") items.push({ ...old, match: undefined, byHand: old.byHand ?? old.choice!.by, rev: old.rev + 1, ...(old.match && old.choice ? { choice: undefined, keptReason: old.choice.reason || old.keptReason } : {}) });
  }
  v.items = items;
}
function dropChoice(v: Visit, item: Item, why: string) {
  v.log.push({ at: new Date().toISOString(), by: "The app", what: `${why}, so the choice on "${item.handout}" is open again. It was: ${item.choice!.answer === "give" ? "give it" : "do not give it"}${item.choice!.reason ? `, ${item.choice!.reason}` : ""} (${item.choice!.by})` });
  item.keptReason = item.choice!.reason || item.keptReason;
  item.choice = undefined;
}

// ---------- What a person can do. Each one runs inside the store's lock. ----------

/** Every action comes through here: it is logged with a name, and a packet that was ready goes back to draft. What it was stays in `earlier`. */
function act(v: Visit, by: User, what: string) {
  if (v.ready) {
    v.earlier.push({ ...v.ready, back: { by: by.name, at: new Date().toISOString(), why: what } });
    v.ready = undefined;
    log(v, by, "Took the packet back to draft");
  }
  log(v, by, what);
}

const titleOf = (lib: Library, id: string) => {
  const h = findHandout(lib, id);
  return h ? `"${latest(h).title}"` : "a handout";
};

/** One decision on one card. There is no way to decide on more than one. `answer` null takes it back. */
export function decide(v: Visit, lib: Library, id: string, input: { answer: "give" | "no" | null; reason: string; confirmed: boolean; rev: unknown }, by: User): void {
  const item = v.items.find((i) => i.handout === id);
  const card = item && cardOf(v, item, lib, where());
  if (!item || !card || !cardsOf(v, lib, where()).some((c) => c.handout === id)) throw refuse("Not found", "This handout is not on the page any more. Your text is still here.", 404);
  if (input.rev !== item.rev) throw refuse("This card changed", "Somebody else changed it, or an earlier save did go through. The page now shows the newest state. Your text is still here.");
  if (input.answer === null) {
    if (!item.choice) throw refuse("Nothing to take back", "Nobody has decided on this handout.");
    if (item.byHand && !item.match) v.items = v.items.filter((i) => i !== item);
    else {
      item.keptReason = item.choice.reason || undefined;
      item.choice = undefined;
      item.rev += 1;
    }
    act(v, by, `Took back the choice on ${titleOf(lib, id)}`);
    return;
  }
  if (input.answer === "give") {
    if (card.blocked.length) throw refuse("This handout cannot be given", card.blocked.join(" "));
    if (card.needsConfirm && !input.confirmed) throw refuse("Read both first", card.conflicts.length ? "This handout may not go with the note. Compare the lines, then tick the box." : "M1 did not check this handout against the note. Read both, then tick the box.", 400);
  }
  item.choice = { answer: input.answer, reason: input.reason, confirmed: input.answer === "give" && card.needsConfirm, by: by.name, byId: by.id, at: new Date().toISOString() };
  item.keptReason = undefined;
  item.rev += 1;
  act(v, by, `${input.answer === "give" ? "Gives" : "Does not give"} ${titleOf(lib, id)}, version ${item.n}${item.choice.confirmed ? ", after a look at both texts" : ""}${input.reason ? `. ${input.reason}` : ""}`);
}

/** Adds an approved handout to the page. It is not chosen yet: the clinician then reads it and decides, as for every other card. */
export function addByHand(v: Visit, lib: Library, id: unknown, by: User): void {
  const h = typeof id === "string" ? findHandout(lib, id) : undefined;
  if (!h) throw refuse("Not found", "This handout is not in the library any more.", 404);
  const why = whyNot(h, undefined, v, where());
  if (why.length) throw refuse("This handout cannot be given", why.join(" "));
  const { n } = latest(h);
  const old = v.items.find((i) => i.handout === h.id);
  if (old && old.n === n && cardsOf(v, lib, where()).some((c) => c.handout === h.id)) throw refuse("Already on the page", "This handout is already there. Decide on it in its card.");
  const match = old?.n === n ? old.match : undefined;
  v.items = [...v.items.filter((i) => i !== old), { handout: h.id, n, match, byHand: by.name, keptReason: old?.choice?.reason || old?.keptReason, rev: (old?.rev ?? -1) + 1 }];
  act(v, by, `Added ${titleOf(lib, h.id)} by hand`);
}

export function setNote(v: Visit, text: string, rev: unknown, by: User): void {
  if (rev !== v.note.rev) throw refuse("This note changed", "Somebody else changed the note for the patient. Nothing was saved. Your text is still here, and the page shows both versions.");
  if (text === v.note.text) throw refuse("Nothing to save", "The note is the same as before.", 400);
  v.note = { text, rev: v.note.rev + 1, by: by.name };
  act(v, by, text ? "Changed the note for the patient" : "Removed the note for the patient");
}

/** The age and the language decide which handouts are allowed, so every choice goes back to "to decide". */
export function setPatient(v: Visit, input: { ageMonths: number; language: Lang; rev: unknown }, by: User): void {
  if (input.rev !== v.patientRev) throw refuse("This changed", "Somebody else changed the age or the language. Nothing was saved. The page now shows the newest state.");
  if (input.ageMonths === v.ageMonths && input.language === v.language) throw refuse("Nothing to save", "The age and the language are the same as before.", 400);
  act(v, by, `Changed the patient from ${ageText(v.ageMonths)}, ${LANGS[v.language]} to ${ageText(input.ageMonths)}, ${LANGS[input.language]}`);
  Object.assign(v, { ageMonths: input.ageMonths, language: input.language, patientRev: v.patientRev + 1 });
  if (v.readWith.length || v.run) v.stale = "The age or the language was changed after M1 read the note.";
  for (const i of v.items) {
    if (i.choice) dropChoice(v, i, "The age or the language changed");
    i.rev += 1;
  }
}

/** Another clinician may see this visit and work on it, or not any more. One clinician always stays. */
export function setTeam(v: Visit, person: User, on: boolean, by: User): void {
  const here = v.team.some((t) => t.id === person.id);
  if (here === on) throw refuse("Nothing to save", on ? `${person.name} can already see this visit.` : `${person.name} cannot see this visit any more.`);
  if (!on && v.team.length === 1) throw refuse("Not removed", "One clinician must stay with this visit.");
  v.team = on ? [...v.team, { id: person.id, name: person.name }] : v.team.filter((t) => t.id !== person.id);
  act(v, by, on ? `${person.name} can now see and change this visit` : `${person.name} cannot see this visit any more`);
}

export function askAgain(v: Visit, by: User): string {
  const id = beginRun(v);
  act(v, by, "Asked M1 to read the visit again");
  return id;
}

/** `saw` names everything that was on the page of the clinician. When anything is different now, nothing is made ready. */
export function makeReady(v: Visit, lib: Library, input: { saw: unknown; read: unknown }, by: User): void {
  const w = where();
  if (v.run) throw refuse("Still working", "M1 is reading this visit. Wait until it is done.");
  if (isReady(v)) throw refuse("Already ready", `${v.ready!.by} made this packet ready.`);
  if (input.saw !== sawOf(v, lib, w)) throw refuse(CHANGED, "Somebody changed the visit or the library. Nothing was made ready. The page now shows the newest state. Read what is new, then press the button again.");
  if (input.read !== true) throw refuse("Read it first", "Say that you read the visit note and every handout in the packet.", 400);
  const cards = cardsOf(v, lib, w);
  const bad = cards.filter((c) => c.choice?.answer === "give" && c.blocked.length);
  if (bad.length) throw refuse("A handout cannot be given", bad.map((c) => `${c.title}: ${c.blocked.join(" ")}`).join(" "));
  const open = cards.filter((c) => !c.decided).length;
  if (open) throw refuse("Not decided yet", `${open === 1 ? "1 handout is" : `${open} handouts are`} still to decide.`);
  const gives = cards.filter((c) => c.choice?.answer === "give");
  if (!gives.length) throw refuse("The packet is empty", "Choose at least one handout to give.", 400);
  log(v, by, `Made the packet ready to give: ${gives.map((c) => `"${c.title}", version ${c.n}`).join("; ")}`);
  v.ready = { by: by.name, byId: by.id, at: new Date().toISOString(), saw: seal(v), handouts: gives.map((c) => ({ id: c.handout, version: c.content })), note: v.note.text };
}
export function backToDraft(v: Visit, by: User): void {
  if (!v.ready) throw refuse("Already a draft", "This packet is not ready to give.");
  act(v, by, "Opened the packet again");
}
export function mayDelete(v: Visit): void {
  if (v.ready || v.earlier.length) throw refuse("Not deleted", "This visit had a packet that was ready to give. It stays as the record of what the patient got.");
}

