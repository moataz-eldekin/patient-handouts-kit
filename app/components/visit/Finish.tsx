"use client";

import Link from "next/link";
import { useState } from "react";
import { notChosen, type Part, TwoVersions } from "@/components/visit/TwoVersions";
import type { VisitPart } from "@/components/visit/VisitPage";
import { Button, buttonClass } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Field, Textarea } from "@/components/ui/Field";
import { api, asAppError, postJson, sendJson } from "@/lib/client";
import { putAside, useForm } from "@/lib/forms";
import { DRAFT_LABEL, leftText } from "@/lib/labels";
import { useFocusAfter } from "@/lib/live";
import type { AppError } from "@/lib/types";

/** The clinician's own note for the patient, and "Ready to give". They are together, because a note that is not saved must not be left out by mistake. */
export function Finish({ visit: v, url, prefix, checked, news, readNews, save, refresh }: VisitPart & { news: string[]; readNews: () => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<(AppError & { at: string }) | null>(null);
  /** The tick counts only for the page as it was then. */
  const [readFor, setReadFor] = useState("");
  const form = useForm<string>(`${prefix}note`, { saved: v.patientNote.text, version: v.patientNote.rev, about: "Your note for the patient", words: (t) => t, shown: v.canEdit });
  const head = useFocusAfter<HTMLHeadingElement>(Boolean(busy));
  const read = readFor === v.saw;
  async function run(name: string, fn: () => Promise<unknown>, after?: (saved: VisitPart["visit"]) => void) {
    setBusy(name);
    setError(null);
    try {
      const saved = await save(fn);
      after?.(saved);
    } catch (err) {
      setError({ at: name, ...asAppError(err) });
      void refresh();
    } finally {
      setBusy("");
    }
  }
  const saveNote = () => {
    const text = form.sending();
    void run("note", () => sendJson(`${url}/note`, "PUT", { text, rev: Number(form.version) }), (saved) => form.sent(text, saved.patientNote.text, saved.patientNote.rev));
  };
  const parts: Part[] = [{ key: "note", label: "Note for the patient", mine: form.value, theirs: v.patientNote.text, start: form.base, both: true }];
  const left = leftText(v);
  const final = v.state !== "draft";
  return (
    <section aria-labelledby="finish" className="flex flex-col gap-5 rounded-[16px] bg-paper p-5">
      <h2 id="finish" ref={head} tabIndex={-1} className="text-[18px] font-medium">
        The packet
      </h2>
      {v.canEdit ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && !form.conflict && form.dirty) saveNote();
          }}
        >
          {form.conflict ? (
            <TwoVersions
              title="Somebody else changed the note for the patient"
              intro={`${v.patientNote.by ?? "Somebody"} saved another text while you were typing.`}
              parts={parts}
              onUse={(choices) => {
                for (const x of notChosen(parts, choices)) putAside(prefix, x.about, x.words);
                form.goOn(choices.note === "mine" ? form.value : choices.note === "theirs" ? v.patientNote.text : [v.patientNote.text, form.value].filter(Boolean).join("\n"));
              }}
            />
          ) : null}
          <Field label="Your note for the patient (optional)" htmlFor="patient-note" hint="It is printed on the first page, in your words. M1 does not see it.">
            <Textarea id="patient-note" rows={3} maxLength={1000} value={form.value} onChange={(e) => form.set(e.target.value)} />
          </Field>
          <span className="flex flex-wrap items-center gap-3">
            <Button size="sm" type="submit" variant="secondary" disabled={Boolean(busy) || form.conflict || !form.dirty}>
              {busy === "note" ? "Saving" : "Save the note"}
            </Button>
            <span className="text-[14px] text-graphite">{form.dirty ? "Not saved yet." : v.patientNote.text ? `Saved by ${v.patientNote.by}.` : ""}</span>
          </span>
          {error?.at === "note" ? <ErrorNotice error={error} /> : null}
        </form>
      ) : v.patientNote.text ? (
        <p className="text-[15px] break-words whitespace-pre-wrap">Note for the patient: {v.patientNote.text}</p>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-fog pt-4">
        {final ? (
          <p className="text-[15px]">{checked ? (v.state === "ready" ? "This packet is ready to give. Any change on this page takes it back to draft." : "This packet is old. Open it again to make a new one.") : "The app is asking the server for the newest state."}</p>
        ) : (
          <p className="text-[15px]">
            {v.running ? "M1 is reading the visit." : left ? `Still open: ${left}.` : v.given ? `${v.given} handout${v.given === 1 ? "" : "s"} chosen.` : "No handout is chosen yet."} {DRAFT_LABEL}.
          </p>
        )}
        {news.length && v.canEdit ? (
          <div role="alert" className="flex flex-col gap-2 rounded-[8px] border-2 border-ink p-3 text-[14px]">
            <p className="font-medium">Changed since you opened this page:</p>
            <ul className="list-disc pl-5">
              {news.map((x, i) => (
                <li key={i} className="break-words">
                  {x}
                </li>
              ))}
            </ul>
            <span>
              <Button size="sm" variant="secondary" onClick={readNews}>
                I read the changes
              </Button>
            </span>
          </div>
        ) : null}
        {v.canEdit && !final ? (
          <>
            <label className="flex gap-3 rounded-[12px] bg-cream p-3 text-[14px]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={read} onChange={(e) => setReadFor(e.target.checked ? v.saw : "")} />
              <span>I read the whole visit note and every handout in this packet.{v.notChecked || v.unread.length ? " I know that M1 did not check everything." : ""}</span>
            </label>
            {form.dirty ? <p className="text-[14px]">Your note for the patient is not saved. Save it, or put it back, before you go on.</p> : null}
            <span className="flex flex-wrap gap-2">
              <Button disabled={Boolean(busy) || !read || v.running || Boolean(left) || !v.given || news.length > 0 || form.dirty} onClick={() => void run("ready", () => postJson(`${url}/ready`, { saw: v.saw, read: true }))}>
                {busy === "ready" ? "Saving" : "Ready to give"}
              </Button>
            </span>
          </>
        ) : null}
        {error?.at === "ready" || error?.at === "back" ? <ErrorNotice error={error} /> : null}
        <span className="flex flex-wrap gap-2">
          <Link href={`/print/${v.id}`} className={buttonClass(v.state === "ready" && checked ? "primary" : "secondary", "sm")}>
            {v.state === "ready" && checked ? "Open the packet to print" : "Look at the packet"}
          </Link>
          {v.canEdit && final ? (
            <Button size="sm" variant="secondary" disabled={Boolean(busy)} onClick={() => void run("back", () => api(`${url}/ready`, { method: "DELETE" }))}>
              {busy === "back" ? "Saving" : "Take it back to draft"}
            </Button>
          ) : null}
        </span>
      </div>
    </section>
  );
}
