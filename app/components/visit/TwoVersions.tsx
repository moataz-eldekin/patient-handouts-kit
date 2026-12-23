"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";

export type Choice = "mine" | "theirs" | "both";
/** One field that is different in the two versions. `start` is what was saved when the person started to type. */
export type Part = { key: string; label: string; mine: string; theirs: string; start: string; both?: boolean };
const NAMES: Record<Choice, string> = { mine: "Yours", theirs: "Saved", both: "Both" };

/** What a person did not choose, with the name of its field. Text that was there from the start is not theirs or yours to keep. */
export const notChosen = (parts: Part[], choices: Record<string, Choice>): { about: string; words: string }[] =>
  parts.flatMap((p) => {
    const c = choices[p.key];
    if (c === "both") return [];
    const words = c === "mine" ? p.theirs : p.mine;
    return words && words !== p.start ? [{ about: `${p.label}, ${c === "mine" ? "the version that was saved" : "what you typed"}`, words }] : [];
  });

/**
 * Somebody saved another version while this person was typing. Both are shown, field by field. A field that only one of them changed
 * starts with that change. A field that both changed starts with no choice, and nothing goes on before the person has made one.
 */
export function TwoVersions({ title, intro, parts, button = "Use these choices", onUse, children }: { title: string; intro: ReactNode; parts: Part[]; button?: string; onUse: (choices: Record<string, Choice>) => void; children?: ReactNode }) {
  const [picked, setPicked] = useState<Record<string, Choice>>({});
  const chosen = (p: Part): Choice | undefined => picked[p.key] ?? (p.start === p.theirs ? "mine" : p.start === p.mine ? "theirs" : undefined);
  const open = parts.filter((p) => !chosen(p)).length;
  return (
    <section aria-label="Two versions" className="flex flex-col gap-3 rounded-[12px] border-2 border-ink bg-paper p-4 text-[14px] print:hidden">
      <p role="alert" className="text-[15px] font-medium">
        {title}
      </p>
      <p>{intro}</p>
      {children}
      {parts.map((p) => (
        <div key={p.key} role="radiogroup" aria-label={p.label} className="flex flex-col gap-2 border-t border-fog pt-3">
          <p className="font-medium">
            {p.label}
            {chosen(p) ? "" : ": choose one"}
          </p>
          <div className={`grid gap-2 ${p.both ? "sm:grid-cols-[1fr_1fr_auto]" : "sm:grid-cols-2"}`}>
            {(["mine", "theirs", ...(p.both ? (["both"] as const) : [])] as Choice[]).map((c) => (
              <div key={c} className={`flex min-w-0 flex-col gap-1 rounded-[8px] border p-2.5 ${chosen(p) === c ? "border-ink bg-cream" : "border-fog"}`}>
                <label className="flex cursor-pointer items-center gap-2 font-medium">
                  <input type="radio" name={`two-${p.key}`} className="h-4 w-4 accent-ink" checked={chosen(p) === c} onChange={() => setPicked((cur) => ({ ...cur, [p.key]: c }))} />
                  {NAMES[c]}
                </label>
                {c === "both" ? null : <p className="max-h-64 overflow-y-auto break-words whitespace-pre-wrap">{p[c] || "Empty"}</p>}
              </div>
            ))}
          </div>
        </div>
      ))}
      <div>
        <Button size="sm" disabled={open > 0} onClick={() => onUse(Object.fromEntries(parts.map((p) => [p.key, chosen(p)!])))}>
          {button}
        </Button>
      </div>
      <p className="text-[13px] text-graphite">Nothing is saved yet. What you do not choose stays on this page until you remove it.</p>
    </section>
  );
}
