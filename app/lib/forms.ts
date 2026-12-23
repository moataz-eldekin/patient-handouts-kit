"use client";

/**
 * A form that two people can have open at the same time.
 *
 * What a person typed is kept together with what it started from: the saved content and its version at the first key press. The
 * save sends that version, never the newest one, so the server can refuse a save that would write over somebody else's work.
 * When the saved version moves on, `conflict` is true: the form shows both versions, and the person chooses. Nothing is dropped.
 *
 * The text lives in the browser tab (sessionStorage), under the id of the person, so a failed save or a reload never loses it.
 * When its form is not on the page any more (somebody took the decision back, or the text is new), components/visit/Loose.tsx
 * shows it, so it can be copied.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { keysOf, read, subscribe, write } from "./drafts";

type Entry<T> = {
  value: T;
  /** What was saved when the person started to type, and its version. */
  base: T;
  version: string;
  /** What was sent to the server. When the page later shows it as saved, that save did go through. */
  sent?: T;
  /** What this is and what was typed, in plain words, for when the form is gone. */
  about: string;
  words: string;
};
const PREFIX = "form:";
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const parse = <T,>(raw: string | null): Entry<T> | undefined => {
  try {
    return raw ? (JSON.parse(raw) as Entry<T>) : undefined;
  } catch {
    return undefined;
  }
};

/** The forms that are on the page now. */
const open = new Map<string, number>();

export type Form<T> = {
  value: T;
  set: (v: T) => void;
  /** True when the person typed something that is not saved. */
  dirty: boolean;
  /** Send this with a save. */
  version: string;
  /** The saved content has changed since the person started. `base` is what they started from. */
  conflict: boolean;
  base: T;
  /** What the person typed, in plain words. */
  words: string;
  /** Call before a save, with the content that is sent. */
  sending: () => T;
  /** Call after a save, with what is saved now. Text typed while the save was on its way stays. */
  sent: (value: T, saved: T, version: string | number) => void;
  /** The person has seen the newest version, and goes on from there with `v`. */
  goOn: (v?: T, saved?: T, version?: string | number) => void;
  clear: () => void;
};

export function useForm<T>(
  key: string,
  o: {
    saved: T;
    version: string | number;
    about: string;
    /** What was typed, in plain words. Empty when there is nothing worth keeping. */
    words: (v: T) => string;
    /** False while the form is not on the page. */
    shown?: boolean;
    /** Is this what was sent? By default: the saved content is the same as what was sent. */
    through?: (sent: T, version: string) => boolean;
  },
): Form<T> {
  const id = PREFIX + key;
  const { saved, about, words, shown = true, through } = o;
  const version = String(o.version);
  const raw = useSyncExternalStore(
    subscribe,
    () => read(id),
    () => null,
  );
  let entry = parse<T>(raw);
  let settled = false;
  if (entry?.sent !== undefined && entry.version !== version && (through ? through(entry.sent, entry.version) : equal(entry.sent, saved))) {
    // The answer to the save got lost or came late, but the save went through.
    settled = true;
    entry = equal(entry.value, entry.sent) ? undefined : { ...entry, base: saved, version, sent: undefined };
  }
  if (entry && (equal(entry.value, entry.base) || equal(entry.value, saved))) entry = undefined; // nothing of this person is in it
  const now = entry;

  useEffect(() => {
    if (settled) write(id, now ? JSON.stringify(now) : null);
  }, [settled, id, now]);
  useEffect(() => {
    if (!shown) return;
    open.set(id, (open.get(id) ?? 0) + 1);
    write(id, read(id)); // tells the list of loose texts
    return () => {
      open.set(id, open.get(id)! - 1);
      write(id, read(id));
    };
  }, [shown, id]);

  const put = (e: Entry<T>) => write(id, JSON.stringify(e));
  const make = (v: T): Entry<T> => ({ value: v, base: now?.base ?? saved, version: now?.version ?? version, sent: now?.sent, about, words: words(v) });
  const value = now ? now.value : saved;
  return {
    value,
    set: (v) => put(make(v)),
    dirty: Boolean(now),
    version: now?.version ?? version,
    conflict: Boolean(now) && now!.version !== version,
    base: now?.base ?? saved,
    words: now?.words ?? "",
    sending: () => {
      if (now) put({ ...now, sent: value });
      return value;
    },
    sent: (v, savedNow, versionNow) => {
      const e = parse<T>(read(id));
      if (!e) return;
      if (equal(e.value, v)) write(id, null);
      else put({ ...e, base: savedNow, version: String(versionNow), sent: undefined });
    },
    goOn: (v = value, savedNow = saved, versionNow = version) => {
      if (!parse(read(id)) && equal(v, savedNow)) return;
      if (equal(v, savedNow)) write(id, null);
      else put({ value: v, base: savedNow, version: String(versionNow), about, words: words(v) });
    },
    clear: () => write(id, null),
  };
}

export type LooseText = { key: string; about: string; words: string };
/** Texts of this person under `prefix` whose form is not on the page. Texts that were put aside after a choice are here too. */
export function useLoose(prefix: string): { texts: LooseText[]; remove: (key: string) => void } {
  const list = useSyncExternalStore(
    subscribe,
    () => {
      const found = keysOf(PREFIX + prefix).filter((k) => !open.get(k)).flatMap((k): LooseText[] => {
        const e = parse<unknown>(read(k));
        return e && e.words && !equal(e.value, e.base) ? [{ key: k, about: e.about, words: e.words }] : [];
      });
      return JSON.stringify(found);
    },
    () => "[]",
  );
  return { texts: JSON.parse(list) as LooseText[], remove: useCallback((key: string) => write(key, null), []) };
}

/** Keeps a text that the person did not choose. It stays on the page until they remove it. */
export function putAside(prefix: string, about: string, words: string): void {
  if (words.trim()) write(`${PREFIX}${prefix}aside:${Date.now()}:${about}`, JSON.stringify({ value: words, base: null, version: "", about, words }));
}
