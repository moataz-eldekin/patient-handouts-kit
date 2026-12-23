/** The store, the locks and the roles, in a scratch folder with no keys. Nothing is sent. Run: npx tsx tests/store.ts */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { check, done, refused, same } from "./harness";
import { content, dana, haddad, item, makeVisit, match, nair } from "./fixtures";

async function main() {
  const app = process.cwd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "patient-handouts-test-"));
  fs.symlinkSync(path.join(app, "test-data"), path.join(tmp, "test-data"));
  process.chdir(tmp);
  for (const k of ["SULLY_API_KEY", "SULLY_ACCOUNT_ID", "ADMIN_EMAIL", "ADMIN_PASSWORD"]) delete process.env[k];
  console.warn = () => undefined;
  const store = await import("../lib/store");
  const { beginRun, decide, handed, makeReady, runVisit, setNote, askAgain, where } = await import("../lib/pipeline");
  const { addHandout, approve, editHandout, handoutView, libraryList } = await import("../lib/library");
  const { canSee, viewFor } = await import("../lib/auth");
  const { usable } = await import("../lib/handouts");
  const { isReady, sawOf, stateOf, buildView } = await import("../lib/view");
  const { listSamples, sampleText } = await import("../lib/samples");
  const { cleanText, linesFromText } = await import("../lib/lines");

  // The library on the first start.
  let lib = await store.getLibrary();
  same("24 samples, approved for demo mode only", [lib.handouts.length, usable(lib, where()).length, usable(lib, { ...where(), demo: false }).length], [24, 24, 0]);
  check("and nobody's name is on that approval", lib.handouts.every((h) => h.versions[0].approved!.demo && !h.versions[0].approved!.byId));
  process.env.SULLY_API_KEY = "x";
  check("with keys, the list and the page say that they need approval", libraryList(lib).rows.every((r) => r.state === "waiting") && handoutView(lib.handouts[0]).now.approved === undefined);
  delete process.env.SULLY_API_KEY;

  // Many saves at the same time.
  await Promise.all(Array.from({ length: 30 }, (_, i) => store.updateLibrary((l) => addHandout(l, content({ title: `H${i}` }), `k${i}`, dana))));
  same("30 new handouts together, 30 kept", (await store.getLibrary()).handouts.length, 54);
  await Promise.all([1, 2].map(() => store.updateLibrary((l) => addHandout(l, content({ title: "H1" }), "k1", dana))));
  same("the same form two times: one handout", (await store.getLibrary()).handouts.length, 54);
  const race = await Promise.allSettled(Array.from({ length: 10 }, (_, i) => store.updateHandout("ankle-sprain", (h) => editHandout(h, content({ title: `Ankle ${i}` }), 1, dana))));
  same("10 editors, one version: one wins, 9 are told", race.filter((r) => r.status === "fulfilled").length, 1);
  lib = await store.getLibrary();
  same("a change of a sample needs approval, in demo mode too", [usable(lib, where()).some((h) => h.id === "ankle-sprain"), lib.handouts.find((h) => h.id === "ankle-sprain")!.versions.length], [false, 2]);
  await refused("a handout that does not exist", 404, () => store.updateHandout("__proto__", () => undefined));
  const revBefore = lib.rev;
  await store.updateLibrary(() => undefined);
  same("no change, no new number", (await store.getLibrary()).rev, revBefore);

  // Visits.
  const v = makeVisit({ id: "race", readWith: [{ id: "asthma", n: 1 }], items: [item("asthma", match("now", "now"))] });
  await store.addVisit(v);
  const saves = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => store.updateVisit("race", (x, l) => decide(x, l, "asthma", { answer: "give", reason: `r${i}`, confirmed: false, rev: 0 }, nair))));
  same("20 decisions on one card: one wins, 19 are told", saves.filter((r) => r.status === "fulfilled").length, 1);
  await refused("a visit that does not exist", 404, () => store.updateVisit("nope", () => undefined));
  await refused("an id that is a path", 404, () => store.updateVisit("../library", () => undefined));
  check("reading an id that is a path", (await store.getVisit("../library")) === undefined);
  const before = JSON.stringify(await store.getVisit("race"));
  await refused("a refused change", 409, () => store.updateVisit("race", (x) => ((x.title = "changed"), setNote(x, "a", 5, nair))));
  same("writes nothing", JSON.stringify(await store.getVisit("race")), before);
  for (let i = 0; i < 10; i++) {
    // "Ready to give" and a change by a colleague at the same time.
    const id = `pair${i}`;
    await store.addVisit(makeVisit({ ...JSON.parse(before), id }));
    const page = (await store.getVisit(id))!;
    const saw = sawOf(page, await store.getLibrary(), where());
    const both = await Promise.allSettled([store.updateVisit(id, (x) => setNote(x, "From a colleague", 0, haddad)), store.updateVisit(id, (x, l) => makeReady(x, l, { saw, read: true }, nair))]);
    if (both[1].status === "fulfilled" || isReady((await store.getVisit(id))!)) check("ready over a change that the clinician did not see", false);
  }
  // "Ready to give" and a new version of a chosen handout at the same time.
  await store.addVisit(makeVisit({ ...JSON.parse(before), id: "lib-race" }));
  const saw = sawOf((await store.getVisit("lib-race"))!, await store.getLibrary(), where());
  await Promise.allSettled([store.updateHandout("asthma", (h) => editHandout(h, content({ title: "Asthma, new" }), 1, dana)), store.updateVisit("lib-race", (x, l) => makeReady(x, l, { saw, read: true }, nair))]);
  same("a handout that changed first is not in a ready packet", stateOf((await store.getVisit("lib-race"))!, await store.getLibrary(), where()), "draft");
  await store.updateHandout("asthma", (h) => approve(h, 2, nair));
  same("the same form for a visit two times: one visit", [(await store.addVisit(makeVisit({ id: "a", clientKey: "k" }))).added, (await store.addVisit(makeVisit({ id: "b", clientKey: "k" }))).visit.id], [true, "a"]);

  // Who may see what.
  const admin = { ...nair, id: "u-admin", role: "admin" as const };
  same("a clinician sees only own patients, an admin all, an editor none", [canSee(nair, v), canSee(haddad, v), canSee(admin, v), canSee(dana, v), canSee({ ...dana, id: nair.id }, v)], [true, false, true, false, false]);
  same("only the clinicians of the visit can change it", [viewFor(nair, v, lib).canEdit, viewFor(admin, v, lib).canEdit], [true, false]);
  const seeds = await store.listUsers();
  same("the logins of the first start", seeds.map((u) => u.role).sort(), ["admin", "clinician", "clinician", "editor"]);
  check("no password hash leaves the store", seeds.every((u) => !("passwordHash" in u)));

  // A run that stopped halfway, and a result that comes too late.
  const old = makeVisit({ id: "old-run", run: { id: "r1", startedAt: new Date(Date.now() - 3_600_000).toISOString() } });
  check("a run that stopped halfway: not checked", viewFor(nair, old, lib).notChecked!.includes("stopped halfway") && !viewFor(nair, old, lib).running);
  const late = makeVisit({ id: "late" });
  const first = beginRun(late);
  late.run!.id = "newer";
  await store.addVisit(late);
  await runVisit("late", first);
  check("the result of an older run is thrown away", (await store.getVisit("late"))!.run!.id === "newer" && !(await store.getVisit("late"))!.problem);
  await store.addVisit(makeVisit({ id: "own" }));
  let own = "";
  await store.updateVisit("own", (x) => void (own = beginRun(x)));
  check("nothing was sent without keys", handed({}, await store.getLibrary(), where()).length > 0);

  // Every sample with its saved replies.
  const all = await listSamples();
  same("10 samples", all.length, 10);
  for (const s of all) {
    if (!fs.existsSync(path.join(app, "test-data", "practice", s.slug, "replies.json"))) {
      check(`${s.slug}: has saved replies`, false);
      continue;
    }
    const text = cleanText((await sampleText(s.slug))!);
    const x = makeVisit({ id: s.slug, demo: true, sample: s.slug, text, lines: linesFromText(text), ageMonths: s.ageMonths, language: s.language, readWith: [], title: s.title });
    const run = beginRun(x);
    await store.addVisit(x);
    await runVisit(x.id, run);
    const saved = (await store.getVisit(x.id))!;
    const view = buildView(saved, await store.getLibrary(), where(), { canEdit: true, calls: true });
    check(`${s.slug}: read from the saved replies, $0`, !view.notChecked && view.cards.length > 0 && !view.running && view.calls.every((c) => c.demo && !c.cost), [view.notChecked, view.cards.length]);
    check(`${s.slug}: a draft with nothing chosen`, view.state === "draft" && view.cards.every((c) => !c.choice));
    if (s.slug === "03-twisted-ankle") check("a sample handout that was changed since: it cannot be given, and the page says that M1 has not seen it", view.cards.find((c) => c.handout === "ankle-sprain")!.blocked.length > 0, view.cards);
    let again = "";
    await store.updateVisit(x.id, (y) => void (again = askAgain(y, nair)));
    await runVisit(x.id, again);
    check(`${s.slug}: asked again, the same cards`, JSON.stringify((await store.getVisit(x.id))!.items.map((i) => i.match)) === JSON.stringify(saved.items.map((i) => i.match)));
  }
  void own;
  fs.rmSync(tmp, { recursive: true });
  done("store");
}
void main();
