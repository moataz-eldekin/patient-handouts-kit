/**
 * Tiny JSON file store under app/data/ (gitignored). No database to install.
 *
 *   data/accounts.json      the logins (hashed passwords)
 *   data/library.json       every handout with all its versions
 *   data/visits/<id>.json   one file per visit (note, M1's answers, choices, packets, log, API calls)
 *
 * Every read-modify-write, and every check that decides if it is allowed, runs inside one lock. A change of a visit sees the
 * library as it is at that moment, because both are read inside the same lock.
 */
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { DATA_DIR, isDemoMode } from "./config";
import { Refusal } from "./http";
import { hashPassword } from "./password";
import { firstVersion, shippedHandouts } from "./samples";
import type { Handout, Library, Role, StoredAccount, User, Visit } from "./types";

const VISITS_DIR = path.join(DATA_DIR, "visits");
const ACCOUNTS_FILE = path.join(DATA_DIR, "accounts.json");
const LIBRARY_FILE = path.join(DATA_DIR, "library.json");
const SAFE_ID = /^[a-zA-Z0-9-]+$/;

// One lock shared by every route in this Node process.
const holder = globalThis as unknown as { __patientHandoutsLock?: Promise<unknown> };
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = (holder.__patientHandoutsLock ?? Promise.resolve()).then(fn, fn);
  holder.__patientHandoutsLock = next.catch(() => undefined);
  return next;
}

async function readJson<T>(file: string): Promise<T | undefined> {
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw err;
  }
}

async function writeJson(file: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 1));
  await fs.rename(tmp, file);
}

const notFound = (what: string) => new Refusal(404, { title: "Not found", message: `This ${what} does not exist.` });

// ---------- Accounts ----------

const DEFAULT_PASSWORD = "change-me";

/** First run: one admin (from ADMIN_EMAIL and ADMIN_PASSWORD), one editor and two clinicians. */
function seedAccounts(): StoredAccount[] {
  const createdAt = new Date().toISOString();
  const env = (k: string) => (process.env[k] ?? "").trim();
  if (!env("ADMIN_EMAIL") || !env("ADMIN_PASSWORD")) console.warn("[auth] ADMIN_EMAIL or ADMIN_PASSWORD is not set. The admin is admin@example.com with the default password. Change it.");
  const make = (role: Role, name: string, email: string, password = DEFAULT_PASSWORD): StoredAccount => ({ id: randomUUID(), role, email, name, createdAt, passwordHash: hashPassword(password) });
  return [
    make("admin", "Admin", env("ADMIN_EMAIL").toLowerCase() || "admin@example.com", env("ADMIN_PASSWORD") || DEFAULT_PASSWORD),
    make("editor", "Dana Whitfield", "editor@example.com"),
    make("clinician", "Dr. Priya Nair", "nair@example.com"),
    make("clinician", "Dr. Amir Haddad", "haddad@example.com"),
  ];
}

async function accountsInLock(): Promise<StoredAccount[]> {
  const existing = await readJson<StoredAccount[]>(ACCOUNTS_FILE);
  if (existing) return existing;
  const seeded = seedAccounts();
  await writeJson(ACCOUNTS_FILE, seeded);
  return seeded;
}
const readAccounts = async () => (await readJson<StoredAccount[]>(ACCOUNTS_FILE)) ?? withLock(accountsInLock);

function toUser({ passwordHash: _hash, ...user }: StoredAccount): User {
  void _hash;
  return user;
}

export async function findAccountByEmail(email: string): Promise<StoredAccount | undefined> {
  const e = email.trim().toLowerCase();
  return (await readAccounts()).find((a) => a.email === e);
}
export async function getUser(id: string): Promise<User | undefined> {
  const a = (await readAccounts()).find((x) => x.id === id);
  return a && toUser(a);
}
export async function listUsers(role?: Role): Promise<User[]> {
  return (await readAccounts()).filter((a) => !role || a.role === role).map(toUser);
}

const EMAIL_TAKEN = () => new Refusal(409, { title: "Check the form", message: "An account with that email already exists." });

export function createUser(input: { name: string; email: string; role: Role }, password: string): Promise<User> {
  return withLock(async () => {
    const accounts = await accountsInLock();
    if (accounts.some((a) => a.email === input.email)) throw EMAIL_TAKEN();
    const account: StoredAccount = { ...input, id: randomUUID(), createdAt: new Date().toISOString(), passwordHash: hashPassword(password) };
    await writeJson(ACCOUNTS_FILE, [...accounts, account]);
    return toUser(account);
  });
}
/** Sets a new password. Works for every account. */
export function setPassword(id: string, password: string): Promise<User> {
  return withLock(async () => {
    const accounts = await accountsInLock();
    const a = accounts.find((x) => x.id === id);
    if (!a) throw notFound("account");
    a.passwordHash = hashPassword(password);
    await writeJson(ACCOUNTS_FILE, accounts);
    return toUser(a);
  });
}
/** Removes a login. Handouts and visits stay. The admin account cannot be removed. */
export function deleteUser(id: string): Promise<void> {
  return withLock(async () => {
    const accounts = await accountsInLock();
    const a = accounts.find((x) => x.id === id);
    if (!a) throw notFound("account");
    if (a.role === "admin") throw new Refusal(409, { title: "Not allowed", message: "The admin account cannot be removed." });
    await writeJson(
      ACCOUNTS_FILE,
      accounts.filter((x) => x.id !== id),
    );
  });
}

// ---------- The library ----------

/** First run: the 24 sample handouts. They start as approved only in demo mode. */
async function libraryInLock(): Promise<Library> {
  const existing = await readJson<Library>(LIBRARY_FILE);
  if (existing) return existing;
  const at = new Date().toISOString();
  const seeded: Library = { rev: 1, handouts: shippedHandouts().map(({ id, content }) => ({ id, versions: [firstVersion(content, isDemoMode(), at)], log: [{ at, by: "The app", what: "Added this sample handout" }] })) };
  await writeJson(LIBRARY_FILE, seeded);
  return seeded;
}
export const getLibrary = async (): Promise<Library> => (await readJson<Library>(LIBRARY_FILE)) ?? withLock(libraryInLock);
/** Read, check and write under the lock. `change` throws a Refusal when it is not allowed, and then nothing is written. */
export function updateLibrary<T>(change: (lib: Library) => T): Promise<{ library: Library; result: T }> {
  return withLock(async () => {
    const library = await libraryInLock();
    const before = JSON.stringify(library.handouts);
    const result = change(library);
    if (JSON.stringify(library.handouts) !== before) {
      library.rev += 1;
      await writeJson(LIBRARY_FILE, library);
    }
    return { library, result };
  });
}
export function updateHandout(id: string, change: (h: Handout) => void): Promise<{ library: Library; handout: Handout }> {
  return updateLibrary((lib) => {
    const h = lib.handouts.find((x) => x.id === id);
    if (!h) throw notFound("handout");
    change(h);
    return h;
  }).then(({ library, result }) => ({ library, handout: result }));
}

// ---------- Visits ----------

const visitFile = (id: string) => path.join(VISITS_DIR, `${id}.json`);

export async function listVisits(): Promise<Visit[]> {
  const files = await fs.readdir(VISITS_DIR).catch(() => [] as string[]);
  const visits = await Promise.all(files.filter((f) => f.endsWith(".json")).map((f) => readJson<Visit>(path.join(VISITS_DIR, f))));
  return visits.filter((c): c is Visit => Boolean(c));
}
export async function getVisit(id: string): Promise<Visit | undefined> {
  return SAFE_ID.test(id) ? readJson<Visit>(visitFile(id)) : undefined;
}
/** Adds a visit. When the same form was sent before and its answer got lost, the visit from then is returned and nothing is added. */
export function addVisit(visit: Visit): Promise<{ visit: Visit; added: boolean }> {
  return withLock(async () => {
    const twin = visit.clientKey && (await listVisits()).find((x) => x.clientKey === visit.clientKey && x.createdBy.id === visit.createdBy.id);
    if (twin) return { visit: twin, added: false };
    await writeJson(visitFile(visit.id), visit);
    return { visit, added: true };
  });
}
/** Read, check and write under the lock. `change` throws a Refusal when it is not allowed, and then nothing is written. */
export function updateVisit(id: string, change: (visit: Visit, library: Library) => void): Promise<{ visit: Visit; library: Library }> {
  return withLock(async () => {
    const visit = SAFE_ID.test(id) ? await readJson<Visit>(visitFile(id)) : undefined;
    if (!visit) throw notFound("visit");
    const library = await libraryInLock();
    change(visit, library);
    visit.updatedAt = new Date().toISOString();
    visit.version += 1;
    await writeJson(visitFile(id), visit);
    return { visit, library };
  });
}
export function deleteVisit(id: string, allowed: (visit: Visit) => void): Promise<void> {
  return withLock(async () => {
    const visit = SAFE_ID.test(id) ? await readJson<Visit>(visitFile(id)) : undefined;
    if (!visit) throw notFound("visit");
    allowed(visit);
    await fs.rm(visitFile(id), { force: true });
  });
}
