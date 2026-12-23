/** The state of a visit: cards, decisions, and when a packet is ready. Run: npx tsx tests/visit.ts */
import { addByHand, askAgain, backToDraft, beginCompare, beginRun, decide, makeReady, mayDelete, setNote, setPatient, setTeam, takeReading, withoutStoppedRun } from "../lib/pipeline";
import { approve, editHandout, handoutInput, withdraw } from "../lib/library";
import { NO_HANDOUT_NAMED, noCards, NOT_NOW_ONLY, NOTHING_FITS, OLD_LABEL, OTHER_PATIENT, packetLabel, READY_LABEL } from "../lib/labels";
import type { Conflict, Handout, Library, Status, Visit } from "../lib/types";
import { buildView, changedSince, isReady, kindOf, sawOf, seal, stateOf } from "../lib/view";
import { content, dana, haddad, handout, item, library, makeVisit, match, nair, version } from "./fixtures";
import { check, done, refused, refusedWith, same } from "./harness";

const w = { day: "2026-12-23", demo: false };
process.env.SULLY_API_KEY = "test"; // the actions ask the app itself if it runs in demo mode
const S: Status[] = ["now", "not_now", "unsure"];
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const view = (v: Visit, lib: Library) => buildView(v, lib, w, { canEdit: true, calls: true });
const conflict: Conflict[] = [{ handoutLine: 2, noteLines: [2], strong: "medicine" }];
const quiet: Conflict[] = [{ handoutLine: 1, noteLines: [1] }];

// Two readings: only when both say the same does the page say it.
for (const a of S) for (const b of S) same(`${a} and ${b}`, kindOf(match(a, b)), a === "now" && b === "now" ? "fits" : a === "not_now" && b === "not_now" ? "not_now" : "unsure");
for (const a of S) same(`${a} and no second reading: not checked`, kindOf(match(a)), "not_checked");

const lib = () => library(handout("ankle"), handout("asthma", { title: "Asthma" }), handout("fever", { title: "Fever" }), handout("child", { title: "Child", toYears: 12 }), handout("es", { title: "Tobillo", language: "es" }), handout("old", { title: "Old", reviewBy: "2025-01-01" }), handout("new", { title: "New", approved: undefined }));

// Where each handout goes.
let L = lib();
const v = makeVisit({ items: [item("ankle", match("now", "now", conflict)), item("asthma", match("not_now", "not_now")), item("fever", match("now", "not_now")), item("child", match("now")), item("es", match("now"))] });
let s = view(v, L);
same("cards", s.cards.map((c) => [c.handout, c.kind]), [["ankle", "fits"], ["fever", "unsure"]]);
same("only named in the note", s.notNow.map((x) => x.handout), ["asthma"]);
check("another age or language: listed with the reason, and no card", s.excluded.length === 2 && s.excluded.every((x) => x.why!.length === 1), s.excluded);
same("nothing is chosen in advance", [s.cards.some((c) => c.choice), s.toDecide, s.state, s.given], [false, 2, "draft", 0]);
check("a conflict shows the lines word for word", s.cards[0].conflicts[0].note[0].text === "No ibuprofen, she takes apixaban." && s.cards[0].conflicts[0].handout.text === "Take ibuprofen with food.");
same("what can be added by hand, and why not", s.offers.filter((o) => o.why.length).map((o) => o.id), ["child", "es", "old", "new"]);

// No card is left: the page says what M1 did, and what code took away.
const says = (over: Partial<Visit>) => { const e = view(makeVisit({ items: [], ...over }), L); return [e.cards.length, e.notChecked, noCards(e)]; };
same("a handout for another age only", says({ items: [item("child", match("now"))], found: [{ lines: [1], handouts: ["child"] }] }), [0, undefined, OTHER_PATIENT]);
same("a handout in another language only", says({ items: [item("es", match("unsure"))], found: [] }), [0, undefined, OTHER_PATIENT]);
same("a problem that is there now, and M1 named no handout for it", says({ items: [], found: [{ lines: [1], handouts: [] }] }), [0, undefined, NO_HANDOUT_NAMED]);
same("a handout named for a problem that is there now, and both readings say not now", says({ items: [item("asthma", match("not_now", "not_now"))], found: [{ lines: [1], handouts: ["asthma"] }] }), [0, undefined, NOT_NOW_ONLY]);
same("the same, with another problem that has no handout", says({ items: [item("asthma", match("not_now", "not_now"))], found: [{ lines: [1], handouts: [] }, { lines: [2], handouts: ["asthma"] }] }), [0, undefined, NOT_NOW_ONLY]);
same("nothing named at all", says({ items: [], found: [] }), [0, undefined, NOTHING_FITS]);
same("only named as past", says({ items: [item("asthma", match("not_now", "not_now"))], found: [] }), [0, undefined, NOTHING_FITS]);
same("the words of the page", [OTHER_PATIENT, NOT_NOW_ONLY, NO_HANDOUT_NAMED], ["M1 pointed at a handout for this visit, but it is in another language or for another age. See the list below.", "M1 named a handout for a problem in this note, but read it as not for this patient now. See the lists below.", "M1 read problems in this note, but named no handout for them. See the list below, and add one by hand if it fits."]);

// Decisions.
const give = (x: Visit, id: string, over = {}) => decide(x, L, id, { answer: "give", reason: "", confirmed: false, rev: x.items.find((i) => i.handout === id)?.rev, ...over }, nair);
async function main() {
  await refusedWith("a conflict needs one more confirmation", 400, ["Compare the lines"], () => give(copy(v), "ankle"));
  await refused("an old number of the card", 409, () => give(copy(v), "ankle", { confirmed: true, rev: 5 }));
  await refused("a handout that is not on the page", 404, () => give(copy(v), "asthma"));
  await refused("a key that every object has", 404, () => give(copy(v), "constructor"));
  const x = copy(v);
  give(x, "ankle", { confirmed: true });
  same("given, with a name and the confirmation", [x.items[0].choice!.by, x.items[0].choice!.confirmed, view(x, L).toDecide, view(x, L).given], ["Dr. Nair", true, 1, 1]);
  decide(x, L, "fever", { answer: "no", reason: "No fever", confirmed: false, rev: 0 }, nair);
  same("nothing left", [view(x, L).toDecide, view(x, L).state], [0, "draft"]);

  // Ready.
  const ready = (y: Visit, l = L, over = {}) => makeReady(y, l, { saw: sawOf(y, l, w), read: true, ...over }, nair);
  await refused("not everything is decided", 409, () => { const y = copy(v); give(y, "ankle", { confirmed: true }); ready(y); });
  await refused("not read", 400, () => ready(copy(x), L, { read: false }));
  await refused("another state than on the page", 409, () => ready(copy(x), L, { saw: sawOf(v, L, w) }));
  await refused("nothing chosen", 400, () => ready(makeVisit(), L));
  await refused("while M1 reads", 409, () => { const y = copy(x); y.run = { id: "r", startedAt: new Date().toISOString() }; ready(y); });
  ready(x);
  s = view(x, L);
  same("ready", [s.state, packetLabel(s, true), s.packet!.handouts.map((h) => h.id)], ["ready", READY_LABEL, ["ankle"]]);
  check("an unconfirmed page never says ready", packetLabel(s, false) === "Checking..." && packetLabel({ state: "old" }, false) === "Checking...");
  same("the packet is the approved version, letter by letter", x.ready!.handouts[0].version, L.handouts[0].versions[0]);
  await refused("ready two times", 409, () => ready(copy(x)));
  await refused("a visit with a ready packet cannot be deleted", 409, () => mayDelete(x));

  // Every change on a ready packet takes it back to draft, with a name.
  const actions: [string, (y: Visit) => void][] = [
    ["a decision", (y) => decide(y, L, "ankle", { answer: "no", reason: "", confirmed: false, rev: y.items[0].rev }, haddad)],
    ["taking a decision back", (y) => decide(y, L, "ankle", { answer: null, reason: "", confirmed: false, rev: y.items[0].rev }, haddad)],
    ["a handout by hand", (y) => addByHand(y, L, "asthma", haddad)],
    ["the note", (y) => setNote(y, "Drink water", 0, haddad)],
    ["the patient", (y) => setPatient(y, { ageMonths: 300, language: "en", rev: 0 }, haddad)],
    ["the team", (y) => setTeam(y, haddad, true, haddad)],
    ["asking M1 again", (y) => void askAgain(y, haddad)],
    ["back to draft", (y) => backToDraft(y, haddad)],
  ];
  for (const [name, act] of actions) {
    const y = copy(x);
    act(y);
    check(`${name}: back to draft, logged with a name, and the old packet is kept`, stateOf(y, L, w) === "draft" && !y.ready && y.earlier.length === 1 && y.earlier[0].back!.by === "Dr. Haddad" && y.log.slice(x.log.length).every((l) => l.by === "Dr. Haddad" || l.by === "The app"), y.log);
    await refused(`${name}: the visit stays as the record`, 409, () => mayDelete(y));
  }
  // Even when a field changes without an action, the packet does not count as ready.
  const parts: [string, (y: Visit) => void][] = [["text", (y) => void (y.text += "x")], ["age", (y) => void y.ageMonths++], ["language", (y) => void (y.language = "es")], ["choice", (y) => void (y.items[0].choice!.reason = "x")], ["match", (y) => void (y.items[0].match!.first.lines = [2])], ["note", (y) => void (y.note.text = "x")], ["topics", (y) => void (y.topics = [])], ["found", (y) => void (y.found = [{ lines: [1], handouts: [] }])], ["quiet note", (y) => void y.items[0].match!.second!.conflicts.push(...quiet)], ["unread", (y) => void (y.unread = ["x"])], ["problem", (y) => void (y.problem = "x")], ["stale", (y) => void (y.stale = "x")]];
  for (const [name, change] of parts) {
    const y = copy(x);
    change(y);
    check(`${name} is part of the seal`, seal(y) !== seal(x) && !isReady(y));
  }

  // The library changes after "Ready to give": the packet stays a record, and says that it is old.
  L = copy(L);
  const L2 = copy(L);
  editHandout(L2.handouts[0], content({ title: "Ankle sprain, new" }), 1, dana);
  const changes: [string, Library][] = [["a new version", L2], ["approval taken back", (() => { const l = copy(L); withdraw(l.handouts[0], 1, nair); return l; })()], ["past its review date", (() => { const l = copy(L); l.handouts[0].versions[0].reviewBy = "2026-01-01"; return l; })()], ["gone", { rev: 2, handouts: [] }]];
  for (const [name, l] of changes) {
    s = view(x, l);
    check(`${name}: old, and what the patient got is the same`, s.state === "old" && packetLabel(s, true) === OLD_LABEL && s.packet!.handouts[0].version.title === "Ankle sprain" && s.changed.length > 0, [s.state, s.changed]);
  }
  const y0 = copy(v);
  give(y0, "ankle", { confirmed: true });
  decide(y0, L, "fever", { answer: "no", reason: "", confirmed: false, rev: 0 }, nair);
  const sawBefore = sawOf(y0, L, w);
  await refused("the library changed between reading the page and the button", 409, () => makeReady(copy(y0), L2, { saw: sawBefore, read: true }, nair));
  await refusedWith("and also with the newest page: this version cannot be given", 409, ["cannot be given"], () => ready(copy(y0), L2));
  same("a chosen handout that changed is named as blocked", view(y0, L2).blockedGives, ["Ankle sprain"]);
  approve(L2.handouts[0], 2, nair);
  await refused("a new approved version is another text: the old choice does not count for it", 409, () => ready(copy(y0), L2));

  // By hand.
  const hand = makeVisit({ readWith: [] });
  for (const id of ["child", "es", "old", "new"]) await refused(`by hand, ${id}`, 409, () => addByHand(copy(hand), L, id, nair));
  await refused("by hand, unknown", 404, () => addByHand(copy(hand), L, "__proto__", nair));
  addByHand(hand, L, "ankle", nair);
  same("by hand: on the page, not chosen yet", [view(hand, L).cards[0].kind, view(hand, L).toDecide], ["by_hand", 1]);
  await refused("by hand, two times", 409, () => addByHand(hand, L, "ankle", nair));
  await refused("M1 never read it, so it needs the confirmation", 400, () => give(hand, "ankle"));
  give(hand, "ankle", { confirmed: true });
  check("without M1, a clinician can still make a packet, and the page says that nothing was checked", Boolean(view(hand, L).notChecked) && (ready(hand), isReady(hand)));
  const named = copy(v);
  addByHand(named, L, "asthma", nair);
  check("named only as past, added by hand: a card with the lines", view(named, L).cards.some((c) => c.handout === "asthma" && c.kind === "by_hand" && c.lines.length > 0 && !c.needsConfirm));
  decide(named, L, "asthma", { answer: "no", reason: "", confirmed: false, rev: 1 }, nair);
  decide(named, L, "asthma", { answer: null, reason: "", confirmed: false, rev: 2 }, nair);
  check("taken back: still a card to decide", view(named, L).cards.some((c) => c.handout === "asthma" && !c.choice));

  // Another age or language.
  const moved = copy(x);
  setPatient(moved, { ageMonths: 11 * 12, language: "en", rev: 0 }, nair);
  same("the age changed: every choice is open again, and the reason is kept", [moved.items.some((i) => i.choice), moved.items[2].keptReason, Boolean(moved.stale)], [false, "No fever", true]);
  check("a handout for this age that M1 did not read in full: not checked", view(moved, L).cards.some((c) => c.handout === "child" && c.kind === "not_checked"));
  await refused("the same age and language", 400, () => setPatient(copy(x), { ageMonths: 360, language: "en", rev: 0 }, nair));
  await refused("an old number", 409, () => setPatient(copy(x), { ageMonths: 300, language: "en", rev: 3 }, nair));

  // M1 reads again.
  const reading = (m: ReturnType<typeof match>, id = "ankle") => ({ matches: [{ id, match: m }], unread: [], readWith: [{ id, n: m.n }], topics: [], calls: [], problem: undefined, topicsProblem: undefined });
  const again = (m: ReturnType<typeof match>) => { const y = copy(y0); takeReading(y, reading(m)); return y.items.find((i) => i.handout === "ankle")!; };
  check("the same answer keeps the choice", again(match("now", "now", conflict)).choice?.answer === "give");
  check("fewer conflicts keep the choice", again(match("now", "now")).choice?.answer === "give");
  check("a new conflict opens it again", !again(match("now", "now", [...conflict, { handoutLine: 1, noteLines: [1], strong: "dose" }])).choice);
  check("a new quiet note opens it again", !again(match("now", "now", [...conflict, ...quiet])).choice);
  check("a strong flag that is only a quiet note now keeps the choice", again(match("now", "now", [{ handoutLine: 2, noteLines: [2] }])).choice?.answer === "give");
  check("another answer opens it again", !again(match("now", "not_now", conflict)).choice);
  check("no second reading opens it again", !again(match("now")).choice);
  check("a new version opens it again", !again({ ...match("now", "now", conflict), n: 2 }).choice);
  const lost = copy(y0);
  takeReading(lost, reading(match("now", "now"), "asthma"));
  check("M1 does not name it any more: a handout that was chosen stays, as a card to decide", view(lost, L).cards.some((c) => c.handout === "ankle" && c.kind === "by_hand" && !c.choice), view(lost, L).cards);
  check("and one that was not chosen goes", !lost.items.some((i) => i.handout === "fever"));

  // Not checked is never "nothing fits".
  check("a problem in the first reading", view(makeVisit({ problem: "M1's reply was cut off." }), L).notChecked!.startsWith("Not checked, a person must read it"));
  check("M1 got no handouts", view(makeVisit({ readWith: [] }), L).notChecked!.startsWith("Not checked, a person must read it"));
  same("handouts without an answer are named, but only for this age and language", view(makeVisit({ unread: ["ankle", "es", "child"] }), L).unread, ["Ankle sprain"]);
  check("one run at a time", (() => { const y = makeVisit(); beginRun(y); try { beginRun(y); return false; } catch { return true; } })());

  // Two levels: a quiet note is on the card, and needs no confirmation.
  const soft = makeVisit({ items: [item("ankle", match("now", "now", quiet))] });
  same("a quiet note", [view(soft, L).cards[0].quiet.length, view(soft, L).cards[0].conflicts.length, view(soft, L).cards[0].needsConfirm], [1, 0, false]);
  give(soft, "ankle");
  same("given without a tick", view(soft, L).given, 1);

  // The age changed while M1 was reading.
  const during = makeVisit({ readWith: [] });
  beginRun(during);
  setPatient(during, { ageMonths: 300, language: "en", rev: 0 }, nair);
  during.run = undefined;
  takeReading(during, reading(match("now", "now")), during.patientRev === 0 ? undefined : during.stale);
  check("the page still says that the age changed after M1 read the note", Boolean(view(during, L).stale), during.stale);

  // The server was started again while M1 was reading.
  const going = makeVisit();
  beginRun(going);
  check("work of this server goes on", withoutStoppedRun(going) === going);
  going.run!.server = "another process";
  const stopped = view(withoutStoppedRun(going), L);
  check("work of an earlier process has stopped, and the page says so", !stopped.running && stopped.notChecked!.includes("The server was probably restarted. You can ask M1 again."), stopped.notChecked);
  check("and M1 can be asked again at once", (() => { const y = Object.assign(going, withoutStoppedRun(going)); beginRun(y); return Boolean(y.run); })());

  // Comparing one handout that was added by hand.
  const one1 = makeVisit();
  addByHand(one1, L, "ankle", nair);
  check("by hand: the card says that its text was not compared", view(one1, L).cards[0].notCompared);
  await refused("only a handout that was added by hand", 404, () => beginCompare(copy(v), L, "ankle", nair));
  await refused("a handout that is not on the page cannot be compared", 404, () => beginCompare(makeVisit(), L, "__proto__", nair));
  beginCompare(one1, L, "ankle", nair);
  check("logged with a name", one1.log.at(-1)!.by === "Dr. Nair" && view(one1, L).cards[0].comparing);
  await refused("one press, one question", 409, () => beginCompare(one1, L, "ankle", nair));
  await refused("no decision while M1 compares", 409, () => give(one1, "ankle", { confirmed: true }));
  await refused("M1 is not asked for the whole visit at the same time", 409, () => askAgain(one1, nair));
  const cut = copy(one1);
  cut.items[0].comparing!.server = "another process";
  const after = view(withoutStoppedRun(cut), L).cards[0];
  check("a restart while it compares: not compared, and it says why", after.notCompared && !after.comparing && after.problem!.includes("restarted"), after);
  Object.assign(one1.items[0], { comparing: undefined, match: { ...match("now", "now", conflict), onlyCompared: true } });
  const compared = view(one1, L).cards[0];
  same("compared: still by hand, with its flag", [compared.kind, compared.notCompared, compared.compared, compared.conflicts.length], ["by_hand", false, "now", 1]);
  await refused("compared already", 409, () => beginCompare(one1, L, "ankle", nair));
  const later = copy(one1);
  takeReading(later, reading(match("now", "now"), "asthma"));
  check("M1 reads the note again and does not name it: the comparison still counts", !view(later, L).cards.find((c) => c.handout === "ankle")!.notCompared);
  setPatient(one1, { ageMonths: 300, language: "en", rev: 0 }, nair);
  check("another age: it must be compared again", view(one1, L).cards[0].notCompared);
  const packed = makeVisit();
  addByHand(packed, L, "ankle", nair);
  give(packed, "ankle", { confirmed: true });
  ready(packed);
  beginCompare(packed, L, "ankle", haddad);
  check("a ready packet goes back to draft", stateOf(packed, L, w) === "draft" && packed.earlier.length === 1);

  // Notes and team.
  const n = makeVisit();
  setNote(n, "Hello", 0, nair);
  await refused("two people, one note: the second is refused", 409, () => setNote(n, "Other", 0, haddad));
  same("and the first text stays", n.note.text, "Hello");
  await refused("the last clinician stays", 409, () => setTeam(n, nair, false, nair));
  mayDelete(n);

  // The library.
  const base = { title: "T", language: "en", fromMonths: 0, toYears: null, topic: "t", notFor: "a\n\nb", source: "s", reviewBy: "2027-01-31", sample: true, sections: [{ heading: "H", text: " one \n\n two " }] };
  same("a handout from a form", [handoutInput(base).notFor, handoutInput(base).sections[0].text], [["a", "b"], "one\ntwo"]);
  const wrong: [string, object][] = [["no title", { title: " " }], ["another language", { language: "constructor" }], ["no sections", { sections: [] }], ["an empty section", { sections: [{ heading: "H", text: " " }] }], ["a day that does not exist", { reviewBy: "2027-02-30" }], ["no date", { reviewBy: "" }], ["ages the wrong way round", { fromMonths: 240, toYears: 10 }], ["an age that is no number", { fromMonths: NaN }], ["too long", { sections: [{ heading: "H", text: "x".repeat(7000) }] }]];
  for (const [name, over] of wrong) await refused(`the form, ${name}`, 400, () => handoutInput({ ...base, ...over }));
  const one: Handout = { id: "h", versions: [version({ approved: undefined })], log: [] };
  await refused("approve another version than the newest", 409, () => approve(one, 2, nair));
  approve(one, 1, nair);
  await refused("approve two times", 409, () => approve(one, 1, haddad));
  await refused("two editors: the second is refused", 409, () => { editHandout(one, content({ title: "A" }), 1, dana); editHandout(one, content({ title: "B" }), 1, dana); });
  same("the first change stays, and needs approval", [one.versions[1].title, one.versions[1].approved, one.versions[0].approved?.by], ["A", undefined, "Dr. Nair"]);
  await refused("no change", 400, () => editHandout(one, content({ title: "A" }), 2, dana));
  await refused("past its date cannot be approved", 409, () => approve({ id: "h", versions: [version({ approved: undefined, reviewBy: "2020-01-01" })], log: [] }, 1, nair));
  same("nothing changed since: no reason", changedSince(x, L, w), []);
  done("visit");
}
void main();
