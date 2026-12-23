"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";
import { HandoutText } from "@/components/library/HandoutText";
import { NoteLines } from "@/components/visit/NoteLines";
import type { VisitPart } from "@/components/visit/VisitPage";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Input } from "@/components/ui/Field";
import { asAppError, postJson, sendJson } from "@/lib/client";
import { useForm } from "@/lib/forms";
import { SAMPLE_LABEL } from "@/lib/handouts";
import { CHECKING, CONFLICT, KIND_LABELS, MATTER_TEXT, NOT_COMPARED, QUIET, STATUS_TEXT } from "@/lib/labels";
import { useFocusAfter } from "@/lib/live";
import type { AppError, Card, Shown } from "@/lib/types";

type Value = { reason: string; confirmed: boolean };

/** One handout, the lines that are the reason, and the clinician's decision. Nothing is chosen in advance. */
export function SuggestionCard({ card: c, visit: v, url, prefix, checked, save, refresh, demo }: VisitPart & { card: Card; demo: boolean }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const saved: Value = { reason: c.choice?.reason ?? c.keptReason ?? "", confirmed: false };
  const form = useForm<Value>(`${prefix}card:${c.handout}`, { saved, version: `${c.n}.${c.rev}`, about: `"${c.title}": your reason`, words: (x) => x.reason, shown: v.canEdit && !c.choice });
  const head = useFocusAfter<HTMLHeadingElement>(Boolean(busy));
  const id = `card-${c.handout}`;

  async function send(answer: "give" | "no" | null) {
    const value = form.sending();
    setBusy(answer ?? "back");
    setError(null);
    try {
      const next = await save(() => sendJson(`${url}/handouts/${c.handout}`, "PUT", { answer, reason: answer ? value.reason : "", confirmed: value.confirmed, rev: Number(form.version.split(".")[1]) }));
      const now = next.cards.find((x) => x.handout === c.handout);
      if (answer) form.sent(value, { reason: now?.choice?.reason ?? now?.keptReason ?? "", confirmed: false }, now ? `${now.n}.${now.rev}` : "gone");
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy("");
    }
  }
  async function compare() {
    if (v.state !== "draft" && !window.confirm("This takes the packet back to draft. Go on?")) return;
    setBusy("compare");
    setError(null);
    try {
      await save(() => postJson(`${url}/handouts/${c.handout}/compare`, {}));
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy("");
    }
  }
  const give = c.choice?.answer === "give";
  const off = Boolean(busy) || v.running || c.comparing;
  return (
    <li id={id} className={`flex min-w-0 scroll-mt-20 flex-col gap-4 rounded-[16px] bg-paper p-5 ${c.conflicts.length && !c.decided ? "outline-2 -outline-offset-2 outline-ink" : ""}`}>
      <div className="flex flex-col gap-2">
        <span className="flex flex-wrap gap-2">
          <Badge tone={c.kind === "fits" ? "sky" : c.kind === "by_hand" ? "fog" : "ink"}>{KIND_LABELS[c.kind]}</Badge>
          {c.conflicts.length ? (
            <Badge tone="ink">
              <TriangleAlert aria-hidden className="h-3.5 w-3.5" strokeWidth={1.5} />
              {CONFLICT}
            </Badge>
          ) : null}
          {c.content.sample ? <Badge tone="outline">{SAMPLE_LABEL}</Badge> : null}
        </span>
        <h3 ref={head} tabIndex={-1} lang={c.content.language} className="text-[19px] font-medium tracking-[-0.02em] break-words">
          {c.title}
        </h3>
        <p className="text-[13px] text-graphite">
          {c.content.topic}. Version {c.n}.{c.content.notFor.length ? ` Not for: ${c.content.notFor.join("; ")}.` : ""}
          {c.byHand ? ` Added by ${c.byHand}.` : ""}
        </p>
      </div>
      {c.readings ? (
        <p className="text-[15px]">
          M1 read this two times and gave two answers. First: {STATUS_TEXT[c.readings[0]]}. Then, with the full handout: {STATUS_TEXT[c.readings[1]]}.
        </p>
      ) : null}
      {c.kind === "not_checked" ? <p className="text-[15px]">M1 did not check the text of this handout against the note. {c.problem}</p> : null}
      {c.notCompared ? (
        <div className="flex flex-col items-start gap-2 text-[15px]" aria-live="polite">
          <p>
            {c.comparing ? "M1 is comparing this handout with the note." : NOT_COMPARED} {c.comparing ? "" : c.problem}
          </p>
          {v.canEdit && !c.comparing ? (
            <Button size="sm" variant="secondary" disabled={off || c.blocked.length > 0} aria-label={`Compare ${c.title} with the note`} onClick={() => void compare()}>
              {busy === "compare" ? "Asking" : "Compare it with the note"}
              {demo ? "" : " (billable)"}
            </Button>
          ) : null}
        </div>
      ) : null}
      {c.compared ? (
        <p className="text-[15px]">
          M1 compared this handout with the note{c.conflicts.length || c.quiet.length ? "" : " and named no conflict"}. The problem of this handout, in the note: {STATUS_TEXT[c.compared]}.
        </p>
      ) : null}
      {c.lines.length ? (
        <div className="flex flex-col gap-2">
          <p className="text-[14px] font-medium">The reason, from the note</p>
          <NoteLines lines={c.lines} />
        </div>
      ) : null}
      {c.conflicts.length ? (
        <div className="flex flex-col gap-3 rounded-[12px] border-2 border-ink p-4">
          <p className="text-[15px] font-medium">{CONFLICT}. Compare the lines.</p>
          {c.conflicts.map((x) => (
            <SideBySide key={x.handout.n} pair={x} lang={c.content.language} />
          ))}
          <p className="border-t border-fog pt-3 text-[14px] text-graphite">The handout is printed as it is. If you still give it, say in your note for the patient what is different for them.</p>
        </div>
      ) : null}
      {c.quiet.length ? (
        <div className="flex flex-col gap-3 rounded-[12px] border border-fog p-4">
          <p className="text-[14px] text-graphite">{QUIET}. M1 took them as about the same thing, and not against each other. It can be wrong.</p>
          {c.quiet.map((x) => (
            <SideBySide key={x.handout.n} pair={x} lang={c.content.language} />
          ))}
        </div>
      ) : null}
      <details className="rounded-[12px] border border-fog p-4">
        <summary className="cursor-pointer text-[15px] font-medium">Read the whole handout</summary>
        <div className="pt-4">
          <HandoutText content={c.content} marked={c.conflicts.map((x) => x.handout.n)} />
        </div>
      </details>
      {c.blocked.length ? <ErrorNotice error={{ title: "This handout cannot be given", message: c.blocked.join(" ") }} /> : null}

      {c.choice ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] bg-cream p-4 text-[15px]">
          {checked ? (
            <p className="min-w-0 break-words">
              <span className="font-medium">{give ? (c.decided ? "Give it" : "Was: give it") : "Do not give it"}</span>, {c.choice.by}.{c.choice.confirmed ? " Read both texts." : ""}
              {c.choice.reason ? ` ${c.choice.reason}` : ""}
            </p>
          ) : (
            <p>{CHECKING}</p>
          )}
          {v.canEdit ? (
            <Button size="sm" variant="secondary" disabled={off} aria-label={`Take back the choice on ${c.title}`} onClick={() => void send(null)}>
              {busy ? "Saving" : "Take back"}
            </Button>
          ) : null}
        </div>
      ) : v.canEdit ? (
        <div role="group" aria-label={`Your decision on ${c.title}`} className="flex flex-col gap-3">
          {form.conflict ? (
            <div role="alert" className="flex flex-col gap-2 rounded-[8px] border-2 border-ink p-3 text-[14px]">
              <p>This card changed since you started. Read it again. Your reason is still in the field.</p>
              <span>
                <Button size="sm" variant="secondary" onClick={() => form.goOn({ ...form.value, confirmed: false })}>
                  I read it again
                </Button>
              </span>
            </div>
          ) : null}
          {c.needsConfirm && !c.blocked.length ? (
            <label className="flex gap-3 rounded-[12px] bg-cream p-3 text-[14px]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={form.value.confirmed} disabled={form.conflict} onChange={(e) => form.set({ ...form.value, confirmed: e.target.checked })} />
              <span>{c.conflicts.length ? "I compared the lines of the note and the handout, and this patient can still get it." : "I read the note and the whole handout, and they go together."}</span>
            </label>
          ) : null}
          <label className="flex flex-col gap-1 text-[14px]">
            Reason (optional)
            <Input value={form.value.reason} maxLength={300} onChange={(e) => form.set({ ...form.value, reason: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" aria-label={`Give ${c.title}`} disabled={off || form.conflict || c.blocked.length > 0 || (c.needsConfirm && !form.value.confirmed)} onClick={() => void send("give")}>
              {busy === "give" ? "Saving" : "Give it"}
            </Button>
            <Button size="sm" variant="secondary" aria-label={`Do not give ${c.title}`} disabled={off || form.conflict} onClick={() => void send("no")}>
              {busy === "no" ? "Saving" : "Do not give it"}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-[15px] font-medium">Not decided yet</p>
      )}
      {error ? <ErrorNotice error={error} /> : null}
    </li>
  );
}

/** Lines of the note beside one line of the handout. A strong flag also says what it is about, and why it is about this patient. */
function SideBySide({ pair: x, lang }: { pair: Shown; lang: string }) {
  return (
    <div className="flex flex-col gap-3 border-t border-fog pt-3">
      {x.strong ? <p className="text-[14px] font-medium">{MATTER_TEXT[x.strong]}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="mb-1 text-[13px] text-graphite">The note</p>
          <NoteLines lines={x.note} />
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-[13px] text-graphite">The handout, &ldquo;{x.handout.heading}&rdquo;</p>
          <p lang={lang} className="text-[15px] break-words">
            {x.handout.text}
          </p>
        </div>
      </div>
      {x.because ? (
        <div>
          <p className="mb-1 text-[13px] text-graphite">Why it is about this patient</p>
          <NoteLines lines={[x.because]} />
        </div>
      ) : null}
    </div>
  );
}
