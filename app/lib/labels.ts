/** The fixed words of the app. Shared by the server and the browser. */
import type { Kind, Matter, State, Status, VisitView } from "./types";

export const DRAFT_LABEL = "Draft, not ready to give";
export const READY_LABEL = "Ready to give";
export const OLD_LABEL = "Old packet, do not give it again";
/** Shown in place of a final state until the server has confirmed it. See lib/live.ts. */
export const CHECKING = "Checking...";
export const NOT_CONFIRMED_LABEL = "Not confirmed";
export const NOT_CHECKED = "Not checked, a person must read it";
export const OTHER_PATIENT = "M1 pointed at a handout for this visit, but it is in another language or for another age. See the list below.";
export const NOT_NOW_ONLY = "M1 named a handout for a problem in this note, but read it as not for this patient now. See the lists below.";
export const NO_HANDOUT_NAMED = "M1 read problems in this note, but named no handout for them. See the list below, and add one by hand if it fits.";
export const NOTHING_FITS = "M1 did not point at any handout for this visit. It can miss one: read the note, and add a handout by hand.";
export const CHANGED = "This changed since you opened it";
export const NOT_SENT = "The app sends nothing to the patient.";
export const NOTHING_IN_LIBRARY = "Nothing in your library for:";
export const CONFLICT = "Possible conflict with the note";
export const MATTER_TEXT: Record<Matter, string> = {
  medicine: "About a medicine",
  dose: "About a dose",
  allergy: "About an allergy",
  not_for: "Your clinic says that this handout is not for these patients",
  plan: "About the plan for this patient",
  not_sorted: "M1 gave no usable answer on how serious this is",
};
export const QUIET = "Read these lines together";
export const NOT_COMPARED = "The text of this handout was not compared with the note.";

export const STATE_LABEL: Record<State, string> = { draft: DRAFT_LABEL, ready: READY_LABEL, old: OLD_LABEL };
/** The one place that decides what a page may say about the packet. An answer that the server has not confirmed is never "ready". */
export const packetLabel = (v: Pick<VisitView, "state">, checked: boolean): string => (checked ? STATE_LABEL[v.state] : v.state === "draft" ? DRAFT_LABEL : CHECKING);

export const KIND_LABELS: Record<Kind, string> = { fits: "May fit this visit", unsure: "Not sure, read both", not_checked: NOT_CHECKED, by_hand: "Added by hand" };
export const STATUS_TEXT: Record<Status, string> = {
  now: "this patient has it or starts it now",
  not_now: "only ruled out, denied, past, or somebody else's",
  unsure: "not sure",
};
export const leftText = (v: Pick<VisitView, "toDecide" | "blockedGives">): string =>
  [...(v.toDecide ? [`${v.toDecide} handout${v.toDecide === 1 ? "" : "s"} to decide`] : []), ...(v.blockedGives.length ? [`cannot be given any more: ${v.blockedGives.join(", ")}`] : [])].join(", ");
/** What other people did after the first `from` entries of the change log, in words. */
export const changesBy = (log: { by: string; byId?: string; what: string }[], from: number, not: string): string[] => log.slice(from).filter((x) => x.byId !== not).map((x) => `${x.by}: ${x.what}`);

/** What the page says in place of cards when a full reading left none. It never says that M1 pointed at nothing when code took a handout away. */
export const noCards = (v: Pick<VisitView, "excluded" | "found">): string =>
  v.excluded.length ? OTHER_PATIENT : v.found.some((f) => f.handouts.length) ? NOT_NOW_ONLY : v.found.length ? NO_HANDOUT_NAMED : NOTHING_FITS;
