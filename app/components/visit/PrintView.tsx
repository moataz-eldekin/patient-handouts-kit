"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { HandoutText } from "@/components/library/HandoutText";
import { LocalDay } from "@/components/LocalDay";
import { NoAnswer } from "@/components/NoAnswer";
import { Button, buttonClass } from "@/components/ui/Button";
import type { Clinic } from "@/lib/clinic";
import { SAMPLE_LABEL } from "@/lib/handouts";
import { CHECKING, DRAFT_LABEL, NOT_CONFIRMED_LABEL, OLD_LABEL, STATE_LABEL } from "@/lib/labels";
import { useLive } from "@/lib/live";
import type { HandoutVersion, Lang, VisitView } from "@/lib/types";

const read = (a: unknown) => (a as { visit: VisitView }).visit;
const newer = (next: VisitView, now: VisitView) => next.version > now.version || (next.version === now.version && next.libraryRev >= now.libraryRev);
/** A print must start this soon after the server's answer. */
const PRINT_MS = 3_000;
/** The few fixed words around the handouts, in the patient's language. */
const WORDS: Record<Lang, { call: string; note: string; sample: string }> = {
  en: { call: "Questions? Call us:", note: "A note from your clinician", sample: SAMPLE_LABEL },
  es: { call: "¿Preguntas? Llámenos:", note: "Una nota de su médico", sample: `Texto de muestra, no revisado por un médico. ${SAMPLE_LABEL}` },
};

/** The packet: the approved texts as they are, the clinic, and the clinician's own note. Nothing that M1 answered is on this page. */
export function PrintView({ initial, clinic, earlier }: { initial: VisitView; clinic: Clinic; earlier?: number }) {
  const { data: v, checked: answered, problem, gone, refresh } = useLive(`/api/visits/${initial.id}`, initial, read, { newer });
  const [asked, setAsked] = useState(0);
  const printed = useRef(0);
  /** When the server answered a question that this page asked for a print. Without a fresh answer, the browser prints no packet. */
  const askedAt = useRef(0);
  const [tooOld, setTooOld] = useState(false);
  const checked = answered && !tooOld;
  const past = earlier ? v.earlier[earlier - 1] : undefined;
  const state = earlier ? "old" : v.state;
  const label = checked ? STATE_LABEL[state] : NOT_CONFIRMED_LABEL;
  const ready = checked && state === "ready";
  const packet = past ?? v.packet;
  const handouts: { id: string; version: HandoutVersion }[] = packet ? packet.handouts : v.cards.filter((c) => c.choice?.answer === "give" && c.decided).map((c) => ({ id: c.handout, version: c.content }));
  const note = packet ? packet.note : v.patientNote.text;
  const say = WORDS[v.language];

  useEffect(() => {
    document.title = `${label}: ${v.title}`;
  }, [label, v.title]);
  /** The page asks the server first, so what is printed is the newest state. */
  const print = useCallback(async () => {
    if (!(await refresh())) return;
    askedAt.current = Date.now();
    setAsked((n) => n + 1);
  }, [refresh]);
  /** The browser's own print command cannot wait for the server. The keys go to our button, and the menu prints a page without the packet. */
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "p") return;
      e.preventDefault();
      void print();
    };
    const before = () => Date.now() - askedAt.current > PRINT_MS && flushSync(() => setTooOld(true));
    const done = () => setTooOld(false);
    window.addEventListener("keydown", keys);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", done);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", done);
    };
  }, [print]);
  useEffect(() => {
    if (asked === printed.current) return;
    printed.current = asked;
    if (checked) window.print();
  }, [asked, checked]);

  if (gone) return <NoAnswer problem={problem!} gone />;
  return (
    <main className="mx-auto flex w-full max-w-[800px] flex-col gap-6 px-6 py-8 print:max-w-none print:px-0 print:py-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href={`/visits/${v.id}`} className={buttonClass("ghost")}>
          <ArrowLeft aria-hidden className="h-4 w-4" strokeWidth={1.5} />
          Back to the visit
        </Link>
        <span className="flex-1" />
        <Button size="sm" disabled={!checked} onClick={() => void print()}>
          <Printer aria-hidden className="h-4 w-4" strokeWidth={1.5} />
          Print or save as PDF
        </Button>
      </div>
      {problem ? (
        <div className="print:hidden">
          <NoAnswer problem={problem} />
        </div>
      ) : null}
      <div role="status" className={`rounded-[4px] border-2 px-4 py-3 text-[16px] print:hidden ${ready ? "border-sky" : "border-ink font-semibold"}`}>
        {!checked ? `${CHECKING} The app has not checked this packet with the server yet, so it is not shown here. Do not use this page.` : `${label}.`}
        {checked && state === "old" ? <p className="font-normal">{past ? `This is what ${past.by} made ready. It was taken back by ${past.back?.by}. It is kept as a record.` : v.changed.join(" ")}</p> : null}
        {ready ? (
          <p>
            Made ready by {v.packet!.by}, <LocalDay iso={v.packet!.at} />.
          </p>
        ) : null}
        {checked && state === "draft" && v.toDecide ? <p className="font-normal">{v.toDecide} still to decide.</p> : null}
      </div>
      {!checked ? <p className="hidden text-[20px] font-semibold print:block">{NOT_CONFIRMED_LABEL}. Do not use this page. To print the packet, use the button &ldquo;Print or save as PDF&rdquo; on the page.</p> : null}
      {checked && !handouts.length ? (
        <p>
          <strong>{label}.</strong> {earlier && !past ? "There is no such packet." : "No handout is chosen yet."}
        </p>
      ) : null}
      {checked
        ? handouts.map(({ id, version: h }, i) => (
            // A table, because browsers repeat its head on every printed page: a label can never be left behind on page one.
            <table key={id} className={`w-full border-collapse ${i ? "break-before-page border-t border-fog print:border-0" : ""}`}>
              <thead>
                <tr>
                  <td className="pb-4">
                    {ready ? null : <p className="mb-2 border-2 border-ink px-3 py-1.5 text-center text-[17px] font-bold">{state === "draft" ? DRAFT_LABEL : OLD_LABEL}</p>}
                    <p className="flex flex-wrap justify-between gap-x-6 border-b border-silver pt-3 pb-2 text-[17px] print:pt-0">
                      <span className="font-semibold">{clinic.name}</span>
                      {clinic.phone ? (
                        <span>
                          <span lang={v.language}>{say.call}</span> <strong>{clinic.phone}</strong>
                        </span>
                      ) : null}
                    </p>
                    {h.sample ? <p className="pt-2 text-[14px] font-semibold">{say.sample}</p> : null}
                  </td>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="align-top">
                    {i === 0 && note ? (
                      <div className="mb-6 break-inside-avoid border-2 border-fog p-4 text-[19px] leading-[1.5]">
                        <p lang={v.language} className="font-semibold">
                          {say.note}
                        </p>
                        <p className="break-words whitespace-pre-wrap">{note}</p>
                      </div>
                    ) : null}
                    <article data-handout={id} data-version={h.n}>
                      <h1 lang={h.language} className="mb-4 text-[30px] leading-tight font-semibold break-words">
                        {h.title}
                      </h1>
                      <HandoutText content={h} large />
                    </article>
                    <p className="mt-5 border-t border-fog pt-2 pb-6 text-[12px] text-graphite">
                      Version {h.n}. {h.approved ? <>Approved by {h.approved.by}, <LocalDay iso={h.approved.at} />.</> : "Not approved."} Review date: {h.reviewBy}. Source: {h.source}.
                    </p>
                  </td>
                </tr>
              </tbody>
            </table>
          ))
        : null}
    </main>
  );
}
