"use client";

import { useState } from "react";
import { type PatientValue, PatientFields } from "@/components/visit/PatientFields";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import type { VisitPart } from "@/components/visit/VisitPage";
import { asAppError, sendJson } from "@/lib/client";
import { useForm } from "@/lib/forms";
import { ageText, LANGS } from "@/lib/handouts";
import { useFocusAfter } from "@/lib/live";
import type { AppError, VisitView } from "@/lib/types";

const toValue = (v: VisitView): PatientValue => ({ years: String(Math.floor(v.ageMonths / 12)), months: String(v.ageMonths % 12), language: v.language });
const words = (v: PatientValue) => `${v.years || "0"} years, ${v.months || "0"} months, ${LANGS[v.language as "en"] ?? "no language"}`;

/** The age and the language of the patient. A change opens every decision again. */
export function PatientBox({ visit: v, url, prefix, save, refresh }: VisitPart) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const form = useForm<PatientValue>(`${prefix}patient`, { saved: toValue(v), version: v.patientRev, about: "The patient's age and language", words, shown: open });
  const head = useFocusAfter<HTMLParagraphElement>(busy, open);
  async function send() {
    const value = form.sending();
    setBusy(true);
    setError(null);
    try {
      const saved = await save(() => sendJson(url, "PATCH", { ...value, rev: Number(form.version) }));
      form.sent(value, toValue(saved), saved.patientRev);
      setOpen(false);
    } catch (err) {
      setError(asAppError(err));
      void refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <p ref={head} tabIndex={-1} className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]">
        <span>
          Patient: <strong className="font-medium">{ageText(v.ageMonths)}</strong>
          {v.ageMonths >= 24 && v.ageMonths % 12 ? ` and ${v.ageMonths % 12} months` : ""}, reads <strong className="font-medium">{LANGS[v.language]}</strong>
        </span>
        {v.canEdit && !open ? (
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
            Change
          </Button>
        ) : null}
      </p>
      {open ? (
        <form
          className="flex max-w-[640px] flex-col gap-4 rounded-[12px] border border-fog p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy && !form.conflict) void send();
          }}
        >
          {form.conflict ? (
            <div role="alert" className="flex flex-col gap-2 rounded-[8px] border-2 border-ink p-3 text-[14px]">
              <p>
                Somebody else changed this to: {words(toValue(v))}. You typed: {form.words}.
              </p>
              <span className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => form.goOn()}>
                  Go on with mine
                </Button>
                <Button size="sm" variant="secondary" onClick={() => form.goOn(toValue(v))}>
                  Keep the saved one
                </Button>
              </span>
            </div>
          ) : null}
          <PatientFields value={form.value} set={form.set} />
          <p className="text-[14px] text-graphite">A change opens every decision on this page again. Then ask M1 to read the visit again.</p>
          {error ? <ErrorNotice error={error} /> : null}
          <span className="flex flex-wrap gap-2">
            <Button size="sm" type="submit" disabled={busy || form.conflict || !form.dirty}>
              {busy ? "Saving" : "Save"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                form.clear();
                setError(null);
                setOpen(false);
              }}
            >
              Cancel
            </Button>
          </span>
        </form>
      ) : null}
    </div>
  );
}
