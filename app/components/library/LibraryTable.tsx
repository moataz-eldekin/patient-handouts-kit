"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { NoAnswer } from "@/components/NoAnswer";
import { Badge } from "@/components/ui/Badge";
import { Field, Input, Select } from "@/components/ui/Field";
import { agesText, LANGS, STATE_LABELS } from "@/lib/handouts";
import { CHECKING } from "@/lib/labels";
import type { LibraryList } from "@/lib/library";
import { useLive } from "@/lib/live";

const read = (a: unknown) => (a as { library: LibraryList }).library;
const newer = (next: LibraryList, now: LibraryList) => next.rev >= now.rev;

export function LibraryTable({ initial }: { initial: LibraryList }) {
  const { data, checked, problem, gone } = useLive("/api/library", initial, read, { newer });
  const [find, setFind] = useState("");
  const [state, setState] = useState("");
  if (gone) return <NoAnswer problem={problem!} gone />;
  const words = find.trim().toLowerCase();
  const rows = data.rows.filter((r) => (!state || r.state === state) && `${r.title} ${r.topic} ${LANGS[r.language]}`.toLowerCase().includes(words));
  return (
    <>
      {problem ? <NoAnswer problem={problem} /> : null}
      <div className="grid gap-4 rounded-[16px] bg-paper p-5 sm:grid-cols-[1fr_240px]">
        <Field label="Find a handout" htmlFor="find">
          <Input id="find" type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Title, topic or language" />
        </Field>
        <Field label="Show" htmlFor="state">
          <Select id="state" value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">All handouts</option>
            {Object.entries(STATE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <p role="status" className="px-1 text-[14px] text-graphite">
        {rows.length} of {data.rows.length} handouts
      </p>
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/library/${r.id}`} className="flex flex-col gap-3 rounded-[16px] bg-paper p-5 hover:brightness-[0.98] md:flex-row md:items-center md:justify-between">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span lang={r.language} className="text-[17px] font-medium break-words">
                  {r.title}
                </span>
                <span className="text-[14px] break-words text-graphite">{r.topic}</span>
                <span className="text-[13px] text-graphite">
                  {LANGS[r.language]}, {agesText(r)}. Version {r.n}. Review date {r.reviewBy}.{r.grade === undefined ? "" : ` Reading level: grade ${r.grade}.`}
                </span>
              </span>
              <span className="flex shrink-0 flex-wrap items-center gap-2">
                {r.sample ? <Badge tone="outline">Sample text</Badge> : null}
                {r.state === "approved" && !checked ? <Badge tone="outline">{CHECKING}</Badge> : <Badge tone={r.state === "approved" ? "sky" : "ink"}>{STATE_LABELS[r.state]}</Badge>}
                <ArrowRight aria-hidden className="h-4 w-4" strokeWidth={1.5} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {rows.length ? null : <p className="rounded-[16px] bg-paper p-6 text-graphite">No handout matches.</p>}
    </>
  );
}
