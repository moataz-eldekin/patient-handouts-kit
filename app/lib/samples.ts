/** The made-up handouts in test-data/library and notes in test-data/practice, with the M1 replies that were saved from a live run. */
import { promises as fs, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { TEST_DATA_DIR } from "./config";
import type { HandoutContent, HandoutVersion, Lang } from "./types";

const DIR = path.join(TEST_DATA_DIR, "practice");
export type Sample = { slug: string; title: string; about: string; ageMonths: number; language: Lang };
export const SAMPLE_BY = "An AI session, for this kit";
export const DEMO_APPROVAL = "Demo mode, nobody has read it";

const file = async (slug: string, name: string): Promise<string | undefined> => (/^[a-z0-9-]+$/.test(slug) ? fs.readFile(path.join(DIR, slug, name), "utf8").catch(() => undefined) : undefined);
const json = async <T>(slug: string, name: string): Promise<T | undefined> => {
  const b = await file(slug, name);
  return b === undefined ? undefined : (JSON.parse(b) as T);
};

export async function getSample(slug: string): Promise<Sample | undefined> {
  const s = await json<Omit<Sample, "slug">>(slug, "visit.json");
  return s && { slug, ...s };
}
export async function listSamples(): Promise<Sample[]> {
  const all = await Promise.all((await fs.readdir(DIR)).sort().map(getSample));
  return all.filter((s): s is Sample => Boolean(s));
}
export const sampleText = (slug: string) => file(slug, "note.txt");
/** Saved M1 replies, by the hash of the whole request: a reply is used only for the exact request it answered. */
export const sampleReplies = async (slug: string): Promise<Record<string, string>> => (await json<Record<string, string>>(slug, "replies.json")) ?? {};

/** The handouts as shipped, in a steady order. */
export function shippedHandouts(dir = path.join(TEST_DATA_DIR, "library")): { id: string; content: HandoutContent }[] {
  return readdirSync(/* turbopackIgnore: true */ dir).filter((f) => f.endsWith(".json")).sort().map((f) => {
    const { id, ...content } = JSON.parse(readFileSync(/* turbopackIgnore: true */ path.join(dir, f), "utf8")) as HandoutContent & { id: string };
    return { id, content };
  });
}
/** Version 1 of a shipped handout. In demo mode it starts as approved, by nobody. With Sully keys, a clinician must approve it first. */
export const firstVersion = (content: HandoutContent, demo: boolean, at: string): HandoutVersion => ({ ...content, n: 1, by: SAMPLE_BY, at, ...(demo ? { approved: { by: DEMO_APPROVAL, at, demo: true } } : {}) });
