"use client";

import { LoaderCircle, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalTime } from "@/components/LocalDay";
import { NoAnswer } from "@/components/NoAnswer";
import { AddByHand } from "@/components/visit/AddByHand";
import { ApiCallsPanel } from "@/components/visit/ApiCallsPanel";
import { Finish } from "@/components/visit/Finish";
import { Loose } from "@/components/visit/Loose";
import { NoteLines } from "@/components/visit/NoteLines";
import { PatientBox } from "@/components/visit/PatientBox";
import { SuggestionCard } from "@/components/visit/SuggestionCard";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { api, asAppError, postJson, sendJson } from "@/lib/client";
import { changesBy, leftText, NOT_CHECKED, NOT_CONFIRMED_LABEL, NOTHING_FITS, NOTHING_IN_LIBRARY, packetLabel } from "@/lib/labels";
import { useFocusAfter, useLive } from "@/lib/live";
import type { AppError, Role, Small, VisitView } from "@/lib/types";

const read = (a: unknown) => (a as { visit: VisitView }).visit;
/** An older copy never replaces a newer one. The library counts too: a handout can lose its approval while the visit stays the same. */
const newer = (next: VisitView, now: VisitView) => next.version > now.version || (next.version === now.version && next.libraryRev >= now.libraryRev);
const every = (v: VisitView) => (v.running || v.cards.some((c) => c.comparing) ? 1500 : undefined);

/** What every part of the page gets. */
export type VisitPart = { visit: VisitView; url: string; prefix: string; checked: boolean; save: (send: () => Promise<unknown>) => Promise<VisitView>; refresh: () => Promise<VisitView | undefined> };

export function VisitPage({ initial, role, userId, clinicians, demo }: { initial: VisitView; role: Role; userId: string; clinicians: { id: string; name: string }[]; demo: boolean }) {
  const router = useRouter();
  const url = `/api/visits/${initial.id}`;
  const { data: v, checked, problem, gone, save, refresh } = useLive(url, initial, read, { newer, every });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  /** How much of the change log this person has seen: what was there when the page opened, or at the last "I read the changes". */
  const [seen, setSeen] = useState(initial.log.length);
  const state = useFocusAfter<HTMLDivElement>(Boolean(busy));
  const prefix = `${userId}:${v.id}:`;
  const part: VisitPart = { visit: v, url, prefix, checked, save, refresh };
  const label = packetLabel(v, checked);
  const waiting = v.state !== "draft" && !checked;
  const mayInvite = v.canEdit || role === "admin";

  async function run(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    setError(null);
    try {
      await save(fn);
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy("");
    }
  }
  async function remove() {
    if (!window.confirm("Delete this visit, its note and every choice? This cannot be undone.")) return;
    setBusy("delete");
    setError(null);
    try {
      await api(url, { method: "DELETE" });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(asAppError(err));
      setBusy("");
    }
  }

  if (gone) return <NoAnswer problem={problem!} gone />;
  const reasons = [...new Set(v.cards.flatMap((c) => c.lines.map((l) => l.n)))];
  const askable = v.canEdit && !v.running && !v.cards.some((c) => c.comparing);
  return (
    <div className="flex flex-1 flex-col">
      {v.state === "ready" && checked ? null : <p className="fixed inset-x-0 top-0 hidden bg-paper py-1 text-center text-[14px] font-semibold print:block">{waiting ? NOT_CONFIRMED_LABEL : label}</p>}
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-6 pt-8 pb-8">
        <Link href="/" className="text-[14px] text-graphite underline-offset-4 hover:underline print:hidden">
          Back to the visits
        </Link>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-[28px] leading-tight font-medium tracking-[-0.03em] break-words md:text-[32px]">{v.title}</h1>
            <p className="text-[14px] text-graphite">
              {v.sourceName}. Added by {v.createdBy}, <LocalTime iso={v.createdAt} />.
            </p>
            <PatientBox {...part} />
          </div>
          <Link href={`/print/${v.id}`} className={`${buttonClass("secondary", "sm")} shrink-0 self-start print:hidden`}>
            <Printer aria-hidden className="h-4 w-4" strokeWidth={1.5} />
            The packet
          </Link>
        </div>

        <div ref={state} tabIndex={-1} role="group" aria-label="The state of this packet" aria-live="polite" className="flex flex-col gap-3 rounded-[16px] border border-fog p-5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="flex flex-wrap gap-2">
              <Badge tone={v.state === "ready" && checked ? "sky" : waiting ? "outline" : "ink"}>{label}</Badge>
              {v.notChecked ? <Badge tone="ink">{NOT_CHECKED}</Badge> : null}
            </span>
            <p className="text-[16px]">
              {waiting
                ? "The app is asking the server for the newest state."
                : v.running
                  ? "M1 is reading the note and the handouts. You can start to read too."
                  : v.state === "ready"
                    ? `${v.packet!.by} made this packet ready. It has ${v.packet!.handouts.length} handout${v.packet!.handouts.length === 1 ? "" : "s"}.`
                    : v.state === "old"
                      ? `The library changed after this packet was made ready. ${v.changed.join(" ")}`
                      : leftText(v)
                        ? `Still open: ${leftText(v)}.`
                        : v.given
                          ? "Every handout is decided. Read the whole note, then press \"Ready to give\"."
                          : "No handout is chosen yet."}
            </p>
            {v.notChecked && !v.running ? <p className="text-[14px]">{v.notChecked}</p> : null}
            {v.stale && !v.running ? <p className="text-[14px]">{v.stale} Ask M1 to read it again.</p> : null}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 print:hidden">
            {v.running ? <LoaderCircle aria-label="M1 is reading" className="h-5 w-5 animate-spin" strokeWidth={1.5} /> : null}
            {askable ? (
              <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => (v.state === "draft" || window.confirm("This takes the packet back to draft. Go on?")) && void run("ask", () => postJson(`${url}/ask`, {}))}>
                {busy === "ask" ? "Asking" : "Ask M1 again"}
                {demo ? "" : " (billable)"}
              </Button>
            ) : null}
          </div>
        </div>
        {problem ? <NoAnswer problem={problem} /> : null}
        {v.error && !v.running ? <ErrorNotice error={v.error} /> : null}
        {error ? <ErrorNotice error={error} /> : null}
        <Loose prefix={prefix} saved={[v.patientNote.text, ...v.cards.flatMap((c) => (c.choice ? [c.choice.reason] : []))]} />
      </section>

      <div className="flex-1 bg-cream">
        <div className="mx-auto grid w-full max-w-[1200px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <h2 className="px-1 text-[20px] font-medium tracking-[-0.02em]">Handouts to decide on ({v.cards.length})</h2>
            {v.cards.length ? (
              <ul className="flex flex-col gap-4">
                {v.cards.map((c) => (
                  <SuggestionCard key={c.handout} card={c} {...part} demo={demo} />
                ))}
              </ul>
            ) : (
              <p className="rounded-[16px] bg-paper p-5 text-[15px]">{v.running ? "M1 is reading." : v.notChecked ? v.notChecked : NOTHING_FITS}</p>
            )}
            {v.found.length && !v.running ? (
              <Box title={`What M1 read as a problem of this patient now (${v.found.length})`}>
                <ul className="flex flex-col gap-3">
                  {v.found.map((f, i) => (
                    <li key={i} className="flex flex-col gap-1 border-t border-fog pt-2">
                      <NoteLines lines={f.lines} />
                      <span className="pl-10 text-[13px] text-graphite">{f.handouts.length ? `Handouts about it: ${f.handouts.join(", ")}` : "M1 names no handout about it."}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[14px] text-graphite">M1 can miss a problem. Read the whole note.</p>
              </Box>
            ) : null}
            {v.unread.length && !v.running ? (
              <Box title={NOT_CHECKED}>
                <p>M1 gave no answer that the app can use for: {v.unread.join(", ")}. Read the note, and add one by hand when it fits.</p>
              </Box>
            ) : null}
            {!v.running && !v.notChecked && (v.topics.length || v.topicsProblem) ? (
              <Box title={v.topics.length ? NOTHING_IN_LIBRARY : "What your library does not have"}>
                {v.topicsProblem ? <p>{v.topicsProblem}</p> : null}
                <ul className="flex flex-col gap-2">
                  {v.topics.map((t) => (
                    <li key={`${t.line.n} ${t.words}`}>
                      <span className="font-medium">&ldquo;{t.words}&rdquo;</span> <span className="text-[13px] text-graphite">(words of line {t.line.n})</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[14px] text-graphite">M1 can miss a topic, or name one that needs no handout.</p>
              </Box>
            ) : null}
            {v.newer.length && !v.running ? (
              <Box title="M1 has not seen these handouts for this visit">
                <p>They are new or changed in the library: {v.newer.join(", ")}. Add one by hand{demo ? "" : ", or ask M1 again"}.</p>
              </Box>
            ) : null}
            <Others title="Named in the note, but not for this patient now" about="M1 read these as only ruled out, denied, past, or somebody else's. Add one by hand if that is wrong." list={v.notNow} />
            <Others title="On a topic of this visit, but not for this patient" about="The app checked the language and the age." list={v.excluded} />
            {v.canEdit ? <AddByHand {...part} /> : null}
            <Finish {...part} news={changesBy(v.log, seen, userId)} readNews={() => setSeen(v.log.length)} />
          </div>
          <section aria-labelledby="note" className="flex min-w-0 flex-col gap-3 rounded-[16px] bg-paper p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-32px)] lg:overflow-y-auto" tabIndex={0}>
            <h2 id="note" className="text-[18px] font-medium">
              The visit note
            </h2>
            <p className="text-[13px] text-graphite">Marked lines are reasons for a handout.</p>
            <NoteLines lines={v.noteLines} marked={reasons} />
          </section>
        </div>
      </div>

      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 py-8 print:hidden">
        <section aria-labelledby="team" className="flex flex-col gap-3 rounded-[16px] border border-fog p-5 text-[15px]">
          <h2 id="team" className="text-[16px] font-medium">
            Clinicians of this visit
          </h2>
          <ul className="flex flex-col gap-2">
            {v.team.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3">
                {t.name}
                {mayInvite && v.team.length > 1 ? (
                  <Button size="sm" variant="ghost" aria-label={`Remove ${t.name} from this visit`} disabled={Boolean(busy)} onClick={() => window.confirm(`${t.name} cannot see this visit any more. Go on?`) && void run("team", () => sendJson(url, "PATCH", { person: t.id, on: false }))}>
                    Remove
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {mayInvite ? (
            <label className="flex flex-wrap items-center gap-2 text-[14px]">
              Let another clinician see and change it
              <select className="rounded-[4px] border border-fog bg-paper px-2 py-1.5" value="" disabled={Boolean(busy)} onChange={(e) => void run("team", () => sendJson(url, "PATCH", { person: e.target.value, on: true }))}>
                <option value="">Choose</option>
                {clinicians
                  .filter((c) => !v.team.some((t) => t.id === c.id))
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : null}
        </section>
        {v.earlier.length ? (
          <section aria-labelledby="earlier" className="flex flex-col gap-3 rounded-[16px] border border-fog p-5 text-[15px]">
            <h2 id="earlier" className="text-[16px] font-medium">
              Earlier packets
            </h2>
            <ul className="flex flex-col gap-2">
              {v.earlier.map((p, i) => (
                <li key={i} className="break-words">
                  <Link href={`/print/${v.id}?earlier=${i + 1}`} className="underline underline-offset-4">
                    Packet {i + 1}
                  </Link>
                  , made ready by {p.by}, <LocalTime iso={p.at} />: {p.handouts.map((h) => `${h.version.title} (version ${h.version.n})`).join(", ")}. Taken back by {p.back?.by}.
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <details className="rounded-[16px] border border-fog p-5">
          <summary className="cursor-pointer text-[16px] font-medium">Change log ({v.log.length})</summary>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px]">
            {v.log.map((x, k) => (
              <li key={k} className="break-words">
                <span className="text-graphite">
                  <LocalTime iso={x.at} /> {x.by}:
                </span>{" "}
                {x.what}
              </li>
            ))}
          </ul>
        </details>
        <ApiCallsPanel calls={v.calls} />
        {v.canEdit && v.state === "draft" && !v.earlier.length ? (
          <div>
            <Button size="sm" variant="ghost" disabled={Boolean(busy)} onClick={() => void remove()}>
              {busy === "delete" ? "Deleting" : "Delete this visit"}
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-[16px] bg-paper p-5 text-[15px]">
      <h2 className="text-[16px] font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Others({ title, about, list }: { title: string; about: string; list: Small[] }) {
  if (!list.length) return null;
  return (
    <details className="rounded-[16px] bg-paper p-5 text-[15px]">
      <summary className="cursor-pointer font-medium">
        {title} ({list.length})
      </summary>
      <p className="pt-2 text-[14px] text-graphite">{about}</p>
      <ul className="flex flex-col gap-4 pt-3">
        {list.map((x) => (
          <li key={x.handout} className="flex flex-col gap-2 border-t border-fog pt-3">
            <span className="font-medium break-words">{x.title}</span>
            {x.why?.map((w) => (
              <span key={w}>{w}</span>
            ))}
            <NoteLines lines={x.lines} />
          </li>
        ))}
      </ul>
    </details>
  );
}
