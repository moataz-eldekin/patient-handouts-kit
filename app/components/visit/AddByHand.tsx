"use client";

import { useState } from "react";
import type { VisitPart } from "@/components/visit/VisitPage";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Field, Input } from "@/components/ui/Field";
import { asAppError, postJson } from "@/lib/client";
import { useFocusAfter } from "@/lib/live";
import type { AppError } from "@/lib/types";

/** Any approved handout of the library, for a clinician who wants one that M1 did not point at. */
export function AddByHand({ visit: v, url, save, refresh }: VisitPart) {
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const [done, setDone] = useState("");
  const head = useFocusAfter<HTMLHeadingElement>(Boolean(busy));
  const words = find.trim().toLowerCase();
  const rows = v.offers.filter((o) => (all || !o.why.length) && `${o.title} ${o.topic}`.toLowerCase().includes(words)).sort((a, b) => a.why.length - b.why.length || a.title.localeCompare(b.title));
  async function add(id: string, title: string) {
    setBusy(id);
    setError(null);
    setDone("");
    try {
      await save(() => postJson(`${url}/handouts`, { handout: id }));
      setDone(`"${title}" is on the page now. Read it and decide.`);
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy("");
    }
  }
  return (
    <section aria-labelledby="by-hand" className="flex flex-col gap-4 rounded-[16px] bg-paper p-5">
      <h2 id="by-hand" ref={head} tabIndex={-1} className="text-[18px] font-medium">
        Add a handout by hand
      </h2>
      <Field label="Find in your library" htmlFor="by-hand-find">
        <Input id="by-hand-find" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Title or topic" />
      </Field>
      <label className="flex gap-3 text-[14px]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={all} onChange={(e) => setAll(e.target.checked)} />
        <span>Show also the handouts that this patient cannot get, and why</span>
      </label>
      <ul className="flex max-h-[360px] flex-col gap-2 overflow-y-auto" tabIndex={0} aria-label="Handouts in the library">
        {rows.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-fog pt-2 text-[15px]">
            <span className="min-w-0 flex-1">
              <span className="block font-medium break-words">{o.title}</span>
              <span className="block text-[13px] break-words text-graphite">{o.why.length ? o.why.join(" ") : o.topic}</span>
            </span>
            {o.why.length ? null : (
              <Button size="sm" variant="secondary" aria-label={`Add ${o.title}`} disabled={Boolean(busy) || v.running} onClick={() => void add(o.id, o.title)}>
                {busy === o.id ? "Adding" : "Add"}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {rows.length ? null : <p className="text-[14px] text-graphite">No handout matches.</p>}
      <p role="status" className="text-[14px]">
        {done}
      </p>
      {error ? <ErrorNotice error={error} /> : null}
    </section>
  );
}
