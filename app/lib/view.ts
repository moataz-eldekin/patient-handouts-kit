/**
 * The state of a visit, and what a page may show of it. Plain code, on the server.
 *
 * `isReady` and `buildView` are the only places that say if a packet is ready. Pages, prints and routes all use them.
 */
import { createHash } from "node:crypto";
import { contentOf, findHandout, handoutLines, handoutState, latest, usable, whyNot, wrongPatient, type Where } from "./handouts";
import { lineText, shownLines } from "./lines";
import { NOT_CHECKED } from "./labels";
import type { Card, HandoutVersion, Item, Kind, Library, Match, Shown, Small, State, Visit, VisitView } from "./types";

const short = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 20);

/** Two readings that say the same: that is the answer. In every other case the page states neither. "not_now" is not a suggestion. */
export function kindOf(m: Match): Kind | "not_now" {
  if (!m.second) return "not_checked";
  if (m.first.status === "now" && m.second.status === "now") return "fits";
  if (m.first.status === "not_now" && m.second.status === "not_now") return "not_now";
  return "unsure";
}

/** The version that M1 read or that a person chose. Versions are never changed, so this is always the same text. */
const versionOf = (lib: Library, item: Pick<Item, "handout" | "n">): HandoutVersion | undefined => findHandout(lib, item.handout)?.versions.find((v) => v.n === item.n);

/** Where each item goes: a card to decide on, only named in the note, or right for another patient. */
export function place(v: Visit, item: Item, lib: Library): "card" | "not_now" | "excluded" {
  if (item.byHand || item.choice) return "card";
  const kind = item.match ? kindOf(item.match) : "not_checked";
  const content = versionOf(lib, item);
  // Only language and age move a handout away from the cards. A changed or no longer approved handout stays, and says so.
  if (content && wrongPatient(content, v).length) return item.match?.first.status === "not_now" ? "not_now" : "excluded";
  return kind === "not_now" ? "not_now" : "card";
}

export function cardOf(v: Visit, item: Item, lib: Library, w: Where): Card | undefined {
  const content = versionOf(lib, item);
  if (!content) return undefined;
  const m = item.match;
  const read = m ? kindOf(m) : undefined;
  const kind: Kind = item.byHand || !read || read === "not_now" ? "by_hand" : read;
  const all = handoutLines(content);
  const shown = (m?.second?.conflicts ?? []).map((c): Shown => ({ note: shownLines(v, c.noteLines), handout: all[c.handoutLine - 1], strong: c.strong, because: c.because === undefined ? undefined : shownLines(v, [c.because])[0] }));
  const conflicts = shown.filter((x) => x.strong);
  const blocked = whyNot(findHandout(lib, item.handout), item.n, v, w);
  const needsConfirm = conflicts.length > 0 || !m?.second;
  const c = item.choice;
  const lines = m ? [...new Set([...m.first.lines, ...(m.second?.lines ?? [])])].sort((a, b) => a - b) : [];
  return {
    handout: item.handout, n: item.n, title: content.title, kind,
    readings: m?.second && kind === "unsure" ? [m.first.status, m.second.status] : undefined,
    problem: m?.problem,
    lines: shownLines(v, lines),
    conflicts, quiet: shown.filter((x) => !x.strong), blocked, needsConfirm,
    compared: m?.onlyCompared ? m.second?.status : undefined,
    notCompared: kind === "by_hand" && !m?.second, comparing: Boolean(item.comparing),
    byHand: item.byHand, choice: c, keptReason: item.keptReason,
    decided: Boolean(c) && !item.comparing && (c!.answer === "no" || (!blocked.length && (!needsConfirm || c!.confirmed))),
    rev: item.rev, content,
  };
}

const ORDER: Kind[] = ["fits", "unsure", "not_checked", "by_hand"];
export function cardsOf(v: Visit, lib: Library, w: Where): Card[] {
  return v.items.filter((i) => place(v, i, lib) === "card").flatMap((i) => cardOf(v, i, lib, w) ?? []).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.lines[0]?.n ?? 999) - (b.lines[0]?.n ?? 999) || a.handout.localeCompare(b.handout));
}

/** The name of everything in a visit that a clinician reads or decides. It is made from the content itself, so no change can be left out by mistake. */
export const seal = (v: Visit): string => short([v.text, v.lines, v.ageMonths, v.language, v.patientRev, v.problem, v.unread, v.found, v.readWith, v.stale, v.items, v.topics, v.topicsProblem, v.note]);

/** What "Ready to give" must name: the visit, and the state of every handout on its cards in the library. */
export const sawOf = (v: Visit, lib: Library, w: Where): string => `${seal(v)}.${short(cardsOf(v, lib, w).map((c) => [c.handout, c.n, contentOf(c.content), c.blocked]))}`;

/** Ready only when a clinician pressed the button for exactly what is here now. */
export const isReady = (v: Visit): boolean => Boolean(v.ready) && !v.run && !v.items.some((i) => i.comparing) && v.ready!.handouts.length > 0 && v.ready!.saw === seal(v);

/** What changed in the library after the packet was made ready. Then it is a record of what was given, and not something to give again. */
export function changedSince(v: Visit, lib: Library, w: Where): string[] {
  return (v.ready?.handouts ?? []).flatMap(({ id, version }) => whyNot(findHandout(lib, id), version.n, v, w).map((why) => `${version.title}: ${why}`));
}
export const stateOf = (v: Visit, lib: Library, w: Where): State => (!isReady(v) ? "draft" : changedSince(v, lib, w).length ? "old" : "ready");

/** Why nobody may read this page as "M1 checked everything". */
export function notChecked(v: Visit): string | undefined {
  if (v.run) return undefined;
  if (v.problem) return `${NOT_CHECKED}. ${v.problem}`;
  if (!v.readWith.length) return `${NOT_CHECKED}. ${v.error ? "M1 has not read this note." : "M1 got no handouts: nothing in the library was approved and in date."}`;
  return undefined;
}

export function buildView(v: Visit, lib: Library, w: Where, options: { canEdit: boolean; calls: boolean }): VisitView {
  const cards = cardsOf(v, lib, w);
  const small = (where: "not_now" | "excluded"): Small[] =>
    v.items.filter((i) => place(v, i, lib) === where).flatMap((i) => {
      const content = versionOf(lib, i);
      const why = whyNot(findHandout(lib, i.handout), i.n, v, w);
      return content ? [{ handout: i.handout, title: content.title, lines: shownLines(v, i.match?.first.lines ?? []), why: where === "excluded" ? why : undefined, rev: i.rev }] : [];
    });
  const state = stateOf(v, lib, w);
  const known = new Set(v.readWith.map((r) => `${r.id}:${r.n}`));
  return {
    id: v.id, version: v.version, libraryRev: lib.rev, title: v.title, sourceName: v.sourceName, createdAt: v.createdAt, createdBy: v.createdBy.name, team: v.team, demo: v.demo,
    ageMonths: v.ageMonths, language: v.language, patientRev: v.patientRev,
    running: Boolean(v.run), error: v.error, notChecked: notChecked(v), stale: v.stale,
    noteLines: v.lines.map((l) => ({ n: l.n, text: lineText(v, l.n)! })),
    cards, notNow: small("not_now"), excluded: small("excluded"),
    topics: (v.topics ?? []).map((t) => ({ words: t.words, line: { n: t.line, text: lineText(v, t.line)! } })),
    topicsProblem: v.topicsProblem,
    found: (v.found ?? []).map((f) => ({ lines: shownLines(v, f.lines), handouts: f.handouts.flatMap((id) => { const h = findHandout(lib, id); return h ? [latest(h).title] : []; }) })),
    unread: v.unread.flatMap((id) => {
      const h = findHandout(lib, id);
      return h && !wrongPatient(latest(h), v).length ? [latest(h).title] : [];
    }),
    newer: v.readWith.length ? usable(lib, w).filter((h) => !known.has(`${h.id}:${latest(h).n}`)).map((h) => latest(h).title) : [],
    offers: lib.handouts.filter((h) => !cards.some((c) => c.handout === h.id && c.n === latest(h).n)).map((h) => ({ id: h.id, title: latest(h).title, topic: latest(h).topic, why: handoutState(h, w.day, w.demo) === "waiting" ? ["Not approved."] : whyNot(h, undefined, v, w) })),
    patientNote: v.note,
    toDecide: cards.filter((c) => !c.choice || (!c.decided && !c.blocked.length)).length,
    blockedGives: cards.filter((c) => c.choice?.answer === "give" && c.blocked.length).map((c) => c.title),
    given: cards.filter((c) => c.choice?.answer === "give" && c.decided).length,
    state,
    saw: sawOf(v, lib, w),
    packet: isReady(v) ? { by: v.ready!.by, at: v.ready!.at, handouts: v.ready!.handouts, note: v.ready!.note } : undefined,
    changed: isReady(v) ? changedSince(v, lib, w) : [],
    earlier: v.earlier.map((p) => ({ by: p.by, at: p.at, back: p.back, note: p.note, handouts: p.handouts })),
    log: v.log,
    calls: options.calls ? v.calls : [],
    canEdit: options.canEdit,
  };
}
