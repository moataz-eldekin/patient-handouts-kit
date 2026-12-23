import path from "node:path";

/** Local JSON store for accounts, the library and visits (gitignored). */
export const DATA_DIR = path.join(process.cwd(), "data");
/** The made-up handouts and notes shipped with the kit. */
export const TEST_DATA_DIR = path.join(process.cwd(), "test-data");
/** The clinic's name and phone on the packet. */
export const CLINIC_FILE = path.join(process.cwd(), "config", "clinic.json");

export const MAX_NOTE_BYTES = 5 * 1024 * 1024;
export const MAX_NOTE_CHARS = 20_000;
export const MAX_NOTE_LINES = 250;
/** A run that is older than this has stopped (for example, the server was restarted). */
export const RUN_TIMEOUT_MS = 5 * 60_000;

/** Sully prices in US dollars, from docs-sully/pricing.md. */
export const PRICES = { m1In: 1.5 / 1e6, m1CachedIn: 0.3 / 1e6, m1Out: 4.6 / 1e6 };

export type SullyConfig = { accountId: string; apiKey: string; baseUrl: string; demo: boolean };

/** Reads Sully settings from .env.local. Without an API key the app runs in demo mode. */
export function getSullyConfig(): SullyConfig {
  const apiKey = (process.env.SULLY_API_KEY ?? "").trim();
  const accountId = (process.env.SULLY_ACCOUNT_ID ?? "").trim();
  const baseUrl = ((process.env.SULLY_API_BASE_URL ?? "").trim() || "https://api.sully.ai").replace(/\/+$/, "");
  return { accountId, apiKey, baseUrl, demo: apiKey === "" };
}

export function isDemoMode(): boolean {
  return getSullyConfig().demo;
}

/** Today on this server, as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
