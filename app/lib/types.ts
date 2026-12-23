// Shared types used by the server and the browser.

/** editor: writes handouts, sees no patient. clinician: approves handouts, and works on the visits of their own patients. admin: accounts, reads everything, decides nothing. */
export type Role = "admin" | "editor" | "clinician";

/** A logged-in account as the app sees it (never includes the password hash). */
export type User = { id: string; role: Role; email: string; name: string; createdAt: string };

/** What is saved in data/accounts.json. */
export type StoredAccount = User & { passwordHash: string };

/** A friendly error that is safe to show in the UI. */
export type AppError = { title: string; message: string; status?: number | null; code?: string; requestId?: string };

/** One request made to Sully, recorded for the API calls panel. */
export type ApiCall = {
  id: string;
  label: string;
  method: string;
  path: string;
  requestHeaders: Record<string, string>;
  requestBody?: string; // truncated for display
  status: number | null;
  ok: boolean;
  latencyMs: number;
  requestId?: string;
  responsePreview?: string;
  error?: string;
  curl: string;
  demo: boolean;
  note?: string;
  /** What this call cost in US dollars, from the Sully price list. */
  cost?: number;
  at: string;
};

export type LogEntry = { at: string; by: string; byId?: string; what: string };

// ---------- The library ----------

export type Lang = "en" | "es";
/** Every line of `text` is one line of the handout. */
export type Section = {
  heading: string;
  text: string;
  /** Set by the editor: this section says when to call or when to get care. Its lines are never a conflict with a note by themselves. */
  help?: true;
};
export type HandoutContent = {
  title: string;
  language: Lang;
  /** The youngest age, in months. */
  fromMonths: number;
  /** The last year of age, for example 17 for "to 17 years". Null: no upper limit. */
  toYears: number | null;
  topic: string;
  /** Who it is not for. For the staff and for M1. It is not printed for the patient. */
  notFor: string[];
  source: string;
  /** The last day on which it may be used, as YYYY-MM-DD. */
  reviewBy: string;
  /** Sample text of this kit. It is printed with a warning until an editor says that the text is the clinic's own. */
  sample: boolean;
  sections: Section[];
};
/** Versions are never changed. A change makes a new one. `demo`: approved only for demo mode, by nobody. */
export type HandoutVersion = HandoutContent & { n: number; by: string; at: string; approved?: { by: string; byId?: string; at: string; demo?: boolean } };
export type Handout = { id: string; versions: HandoutVersion[]; log: LogEntry[]; clientKey?: string };
/** One file, so a check of the library and a save of a visit see the same state. `rev` goes up with every change. */
export type Library = { rev: number; handouts: Handout[] };

// ---------- The visit ----------

/** One numbered line of the note: places in the text. `to` is not included. */
export type Line = { n: number; from: number; to: number };

/** "now": this patient has it or starts it now. "not_now": only ruled out, denied, past, or somebody else's. */
export type Status = "now" | "not_now" | "unsure";
/** What a conflict is about. */
export type Matter = "medicine" | "dose" | "allergy" | "not_for" | "plan" | "not_sorted";
/** Lines of the note, and the line of the handout that may say something else. */
export type Conflict = {
  noteLines: number[];
  handoutLine: number;
  /** Set for a strong flag, which needs one more confirmation. Without it, this is a quiet note. */
  strong?: Matter;
  /** The line of the note that says why the handout line is about this patient, when that depends on sex, age or pregnancy. */
  because?: number;
};
/** A line of the note that M1 took as a problem of this patient now, and the handouts that it named for it. */
export type Found = { lines: number[]; handouts: string[] };

/** What M1 answered about one handout, after code checked every number. No words of M1 are kept. */
export type Match = {
  /** The version that M1 read. */
  n: number;
  first: { status: Status; lines: number[] };
  second?: { status: Status; lines: number[]; conflicts: Conflict[] };
  /** The handout was added by hand, and M1 only compared its lines. It did not say if the handout is right for this patient. */
  onlyCompared?: true;
  /** Why the second reading cannot be used. A person must read this handout against the note. */
  problem?: string;
};

export type Choice = { answer: "give" | "no"; reason: string; confirmed: boolean; by: string; byId: string; at: string };
/** One handout in one visit: what M1 answered, who added it by hand, and what the clinician chose. */
export type Item = {
  handout: string;
  /** The version that this item is about. */
  n: number;
  match?: Match;
  byHand?: string;
  /** M1 is comparing this one handout with the note. */
  comparing?: { id: string; startedAt: string; server?: string };
  choice?: Choice;
  /** Kept when a choice goes back to "to decide". */
  keptReason?: string;
  /** Goes up with every change. A save with an old number is refused. */
  rev: number;
};

/** Exactly what the patient gets: copies of the approved versions, and the note that the clinician typed. */
export type Packet = {
  by: string;
  byId: string;
  at: string;
  /** Names the content of the visit that the clinician saw. See `seal` in lib/review.ts. */
  saw: string;
  handouts: { id: string; version: HandoutVersion }[];
  note: string;
  /** Set when the packet was taken back to draft. */
  back?: { by: string; at: string; why: string };
};

export type Visit = {
  id: string;
  clientKey?: string;
  createdAt: string;
  updatedAt: string;
  /** Goes up with every save, so the browser never puts an older copy over a newer one. */
  version: number;
  demo: boolean;
  title: string;
  createdBy: { id: string; name: string };
  /** The clinicians of this patient. Nobody else may see the visit, except an admin. */
  team: { id: string; name: string }[];
  sourceName: string;
  sample?: string;
  /** Who said that this note may be used. Not needed for the made-up samples. */
  allowed?: { by: string; at: string };
  text: string;
  lines: Line[];
  /** Entered by a person. Code never reads them from the note. */
  ageMonths: number;
  language: Lang;
  patientRev: number;
  /** The run in progress. A result from an older run is thrown away. */
  run?: { id: string; startedAt: string; server?: string };
  error?: AppError;
  /** Why M1's first reading cannot be used in full. The visit is then "Not checked, a person must read it". */
  problem?: string;
  /** The handouts that M1 got, with their versions. Empty: M1 has not read this visit. */
  readWith: { id: string; n: number }[];
  /** Handouts of `readWith` for which M1 gave no answer that code could accept. */
  unread: string[];
  /** What M1 took as a problem of this patient now. Undefined: M1 did not say it in a way that code could accept. */
  found?: Found[];
  /** Why M1's answers are about an older state of the visit. */
  stale?: string;
  items: Item[];
  /** Topics of the visit that no handout covers: words copied from one line, checked by code. */
  topics?: { words: string; line: number }[];
  topicsProblem?: string;
  /** For the patient, typed by the clinician. */
  note: { text: string; rev: number; by?: string };
  ready?: Packet;
  earlier: Packet[];
  log: LogEntry[];
  calls: ApiCall[];
};

// ---------- What a page gets ----------

export type Kind = "fits" | "unsure" | "not_checked" | "by_hand";
export type HandoutLine = { n: number; heading: string; text: string; help?: true };
export type Shown = { note: { n: number; text: string }[]; handout: HandoutLine; strong?: Matter; because?: { n: number; text: string } };
/** One handout that the clinician must decide on. */
export type Card = {
  handout: string;
  n: number;
  title: string;
  kind: Kind;
  readings?: [Status, Status];
  problem?: string;
  /** The reason: lines of the note, word for word. */
  lines: { n: number; text: string }[];
  conflicts: Shown[];
  /** Lines that say something else, but not about a medicine, a dose, an allergy, a "Not for" line or a changed plan. They need no confirmation. */
  quiet: Shown[];
  /** M1 did not compare the text of this handout with the note. A button offers it. */
  /** What M1 said about a handout that was added by hand, when somebody asked it to compare the text. */
  compared?: Status;
  notCompared: boolean;
  /** M1 is comparing it now. */
  comparing: boolean;
  /** Why this handout cannot be given now. Exact checks by code. */
  blocked: string[];
  needsConfirm: boolean;
  byHand?: string;
  choice?: Choice;
  keptReason?: string;
  decided: boolean;
  rev: number;
  content: HandoutVersion;
};
export type Small = { handout: string; title: string; lines: { n: number; text: string }[]; why?: string[]; rev: number };
export type State = "draft" | "ready" | "old";

/** The visit as a page shows it. The server makes it, so every page uses the same checks. */
export type VisitView = {
  id: string;
  version: number;
  libraryRev: number;
  title: string;
  sourceName: string;
  createdAt: string;
  createdBy: string;
  team: { id: string; name: string }[];
  demo: boolean;
  ageMonths: number;
  language: Lang;
  patientRev: number;
  running: boolean;
  error?: AppError;
  /** Set when M1's reading cannot be relied on. The page never says "no handout fits" then. */
  notChecked?: string;
  stale?: string;
  noteLines: { n: number; text: string }[];
  cards: Card[];
  /** M1 read these two times as only ruled out, denied, past or somebody else's. */
  notNow: Small[];
  /** These may be about the patient's problem, but are for another age or language. */
  excluded: Small[];
  topics: { words: string; line: { n: number; text: string } }[];
  topicsProblem?: string;
  /** What M1 took as a problem now, with the titles of the handouts that it named for it. */
  found: { lines: { n: number; text: string }[]; handouts: string[] }[];
  /** Handouts for this age and language for which M1 gave no answer that code could accept. */
  unread: string[];
  /** Approved handouts that M1 has not seen for this visit. */
  newer: string[];
  /** Every handout in the library, for adding by hand. `why` says why code does not allow it. */
  offers: { id: string; title: string; topic: string; why: string[] }[];
  patientNote: { text: string; rev: number; by?: string };
  toDecide: number;
  /** Chosen handouts that cannot be given any more. */
  blockedGives: string[];
  given: number;
  state: State;
  /** Send this with "Ready to give". It names everything that is on the page. */
  saw: string;
  packet?: { by: string; at: string; handouts: { id: string; version: HandoutVersion }[]; note: string };
  /** Why the packet is old. */
  changed: string[];
  earlier: { by: string; at: string; back?: { by: string; at: string; why: string }; handouts: { id: string; version: HandoutVersion }[]; note: string }[];
  log: LogEntry[];
  calls: ApiCall[];
  canEdit: boolean;
};
