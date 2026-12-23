"use client";

import Link from "next/link";
import { useState } from "react";
import { HandoutFields } from "@/components/library/HandoutFields";
import { HandoutText } from "@/components/library/HandoutText";
import { LocalDay, LocalTime } from "@/components/LocalDay";
import { NoAnswer } from "@/components/NoAnswer";
import { Loose } from "@/components/visit/Loose";
import { notChosen, type Part, TwoVersions } from "@/components/visit/TwoVersions";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { asAppError, postJson, sendJson } from "@/lib/client";
import { putAside, useForm } from "@/lib/forms";
import { FIELDS, formWords, type FormValue, toContent, toForm } from "@/lib/handout-form";
import { agesText, AIM, changesOf, LANGS, SAMPLE_LABEL, STATE_LABELS } from "@/lib/handouts";
import { CHECKING } from "@/lib/labels";
import type { HandoutView } from "@/lib/library";
import { useFocusAfter, useLive } from "@/lib/live";
import type { AppError, HandoutVersion, Role } from "@/lib/types";

const read = (a: unknown) => (a as { handout: HandoutView }).handout;
/** The log only grows, so a longer one is newer. The same length can still be a new day: past its review date. */
const newer = (next: HandoutView, now: HandoutView) => next.log.length >= now.log.length;

export function HandoutPage({ initial, role, userId }: { initial: HandoutView; role: Role; userId: string }) {
  const url = `/api/library/${initial.id}`;
  const { data: h, checked, problem, gone, save, refresh } = useLive(url, initial, read, { newer });
  const { now: v } = h;
  const prefix = `${userId}:handout:${h.id}:`;
  const [editing, setEditing] = useState(false);
  const form = useForm<FormValue>(`${prefix}form`, { saved: toForm(v), version: v.n, about: `Your change to "${v.title}"`, words: (f) => Object.entries(formWords(f)).filter(([k, w]) => w !== formWords(toForm(v))[k]).map(([k, w]) => `${k}: ${w}`).join("\n"), shown: editing || role !== "editor" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const state = useFocusAfter<HTMLDivElement>(Boolean(busy), editing);
  const before = h.versions[h.versions.length - 2];
  const changes = before ? changesOf(before, v) : [];

  async function run(name: string, fn: () => Promise<unknown>, after?: (saved: HandoutView) => void) {
    setBusy(name);
    setError(null);
    try {
      const saved = await save(fn);
      after?.(saved);
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy("");
    }
  }
  const send = () => {
    const value = form.sending();
    void run("save", () => sendJson(url, "PUT", { ...toContent(value), from: Number(form.version) }), (saved) => {
      form.sent(value, toForm(saved.now), saved.now.n);
      setEditing(false);
    });
  };
  const sendAction = (action: "approve" | "withdraw") => void run(action, () => postJson(url, { action, n: v.n }));

  if (gone) return <NoAnswer problem={problem!} gone />;
  const mine = formWords(form.value);
  const theirs = formWords(toForm(v));
  const start = formWords(form.base);
  const parts: Part[] = Object.keys(mine).filter((k) => mine[k] !== theirs[k]).map((k) => ({ key: k, label: k, mine: mine[k], theirs: theirs[k], start: start[k] }));

  return (
    <div className="flex flex-1 flex-col">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-6 pt-8 pb-8">
        <Link href="/library" className="text-[14px] text-graphite underline-offset-4 hover:underline">
          Back to the library
        </Link>
        <div className="flex flex-col gap-2">
          <h1 lang={v.language} className="text-[28px] leading-tight font-medium tracking-[-0.03em] break-words md:text-[32px]">
            {v.title}
          </h1>
          <p className="text-[14px] text-graphite">
            {v.topic}. {LANGS[v.language]}, {agesText(v)}.{v.notFor.length ? ` Not for: ${v.notFor.join("; ")}.` : ""}
          </p>
        </div>
        <div ref={state} tabIndex={-1} role="group" aria-label="The state of this handout" aria-live="polite" className="flex flex-col gap-3 rounded-[16px] border border-fog p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap gap-2">
              {h.state === "approved" && !checked ? <Badge tone="outline">{CHECKING}</Badge> : <Badge tone={h.state === "approved" ? "sky" : "ink"}>{STATE_LABELS[h.state]}</Badge>}
              {v.sample ? <Badge tone="outline">{SAMPLE_LABEL}</Badge> : null}
            </span>
            <p className="text-[15px]">
              {h.state === "approved" ? (
                !checked ? (
                  "The app is asking the server for the newest state."
                ) : (
                  <>
                    Version {v.n}. Approved by {v.approved!.by}, <LocalDay iso={v.approved!.at} />. It can be used until {v.reviewBy}.
                  </>
                )
              ) : h.state === "expired" ? (
                `Version ${v.n}. The review date was ${v.reviewBy}. It cannot be suggested or given until an editor sets a new date and a clinician approves it.`
              ) : (
                `Version ${v.n} by ${v.by}. No version of this handout can be suggested or given until a clinician approves this one.`
              )}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {role === "editor" && !editing ? (
              <Button size="sm" onClick={() => setEditing(true)}>
                {form.dirty ? "Go on with your change" : "Change the text"}
              </Button>
            ) : null}
            {role === "clinician" && h.state === "waiting" ? (
              <Button size="sm" disabled={Boolean(busy)} onClick={() => sendAction("approve")}>
                {busy === "approve" ? "Saving" : `I read version ${v.n} and approve it`}
              </Button>
            ) : null}
            {role === "clinician" && h.state === "approved" && v.approved?.demo ? (
              <Button size="sm" disabled={Boolean(busy)} onClick={() => sendAction("approve")}>
                {busy === "approve" ? "Saving" : `I read version ${v.n} and approve it`}
              </Button>
            ) : null}
            {role === "clinician" && h.state === "approved" ? (
              <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => sendAction("withdraw")}>
                {busy === "withdraw" ? "Saving" : "Take back the approval"}
              </Button>
            ) : null}
          </div>
        </div>
        {problem ? <NoAnswer problem={problem} /> : null}
        {error && !editing ? <ErrorNotice error={error} /> : null}
        <Loose prefix={prefix} />
      </section>
      <section className="flex-1 bg-cream">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 py-8 sm:px-6">
          {editing ? (
            <form
              className="flex flex-col gap-6 rounded-[16px] bg-paper p-5 md:p-8"
              onSubmit={(e) => {
                e.preventDefault();
                if (!busy && !form.conflict) send();
              }}
            >
              <h2 className="text-[20px] font-medium tracking-[-0.02em]">Change the handout</h2>
              {form.conflict ? (
                <TwoVersions
                  title="Somebody else saved a new version"
                  intro={`You started from version ${form.version}. Now there is version ${v.n} by ${v.by}. Choose for each part.`}
                  parts={parts}
                  onUse={(choices) => {
                    const value = { ...toForm(v) } as Record<string, unknown>;
                    for (const p of parts) if (choices[p.key] === "mine") for (const f of FIELDS[p.key]) value[f] = form.value[f];
                    for (const x of notChosen(parts, choices)) putAside(prefix, x.about, x.words);
                    form.goOn(value as FormValue);
                  }}
                />
              ) : null}
              <HandoutFields value={form.value} set={form.set} />
              {error ? <ErrorNotice error={error} /> : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={Boolean(busy) || form.conflict || !form.dirty}>
                  {busy === "save" ? "Saving" : "Save as a new version"}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (form.dirty && !window.confirm("Drop your change? The saved handout stays as it is.")) return;
                    form.clear();
                    setError(null);
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <p className="text-[14px] text-graphite">The new version needs approval. Until then, this handout cannot be given. What patients got stays as it was.</p>
              </div>
            </form>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
              <article aria-label="The text" className="flex min-w-0 flex-col gap-5 rounded-[16px] bg-paper p-5 md:p-8">
                {v.sample ? <p className="rounded-[4px] border border-ink px-3 py-2 text-[14px] font-medium">{SAMPLE_LABEL}</p> : null}
                <HandoutText content={v} large />
                <p className="text-[13px] text-graphite">
                  Source: {v.source}. Review date: {v.reviewBy}. {h.grade === undefined ? "The reading level is for English only." : `Reading level: grade ${h.grade}. ${AIM}`}
                </p>
              </article>
              <div className="flex min-w-0 flex-col gap-4">
                {before ? (
                  <section className="flex flex-col gap-3 rounded-[16px] bg-paper p-5 text-[14px]">
                    <h2 className="text-[16px] font-medium">
                      What changed from version {before.n} to {v.n}
                    </h2>
                    {changes.map((c) => (
                      <div key={c.field} className="flex flex-col gap-2 border-t border-fog pt-3">
                        <p className="font-medium">{c.field}</p>
                        <Changed before={c.before} after={c.after} />
                      </div>
                    ))}
                  </section>
                ) : null}
                <Versions list={h.versions} />
                <details className="rounded-[16px] bg-paper p-5 text-[14px]">
                  <summary className="cursor-pointer text-[16px] font-medium">Change log ({h.log.length})</summary>
                  <ul className="mt-3 flex flex-col gap-1.5">
                    {h.log.map((x, k) => (
                      <li key={k} className="break-words">
                        <span className="text-graphite">
                          <LocalTime iso={x.at} /> {x.by}:
                        </span>{" "}
                        {x.what}
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/** Line by line: what is only in the old text, and what is only in the new one. */
function Changed({ before, after }: { before: string; after: string }) {
  const a = before.split("\n").filter(Boolean);
  const b = after.split("\n").filter(Boolean);
  const list = (title: string, lines: string[]) =>
    lines.length ? (
      <div>
        <p className="text-graphite">{title}</p>
        <ul className="flex flex-col gap-0.5">
          {lines.map((l, i) => (
            <li key={i} className="break-words">
              {l}
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  const gone = a.filter((l) => !b.includes(l));
  const fresh = b.filter((l) => !a.includes(l));
  if (!gone.length && !fresh.length) return <p>The order of the lines changed.</p>;
  return (
    <>
      {list("Before", gone)}
      {list("Now", fresh)}
    </>
  );
}

function Versions({ list }: { list: HandoutVersion[] }) {
  if (list.length < 2) return null;
  return (
    <section className="flex flex-col gap-2 rounded-[16px] bg-paper p-5 text-[14px]">
      <h2 className="text-[16px] font-medium">Older versions</h2>
      {list
        .slice(0, -1)
        .reverse()
        .map((v) => (
          <details key={v.n} className="border-t border-fog pt-2">
            <summary className="cursor-pointer">
              Version {v.n} by {v.by}, <LocalDay iso={v.at} />. Not in use any more
            </summary>
            <div className="pt-3">
              <HandoutText content={v} />
            </div>
          </details>
        ))}
    </section>
  );
}
