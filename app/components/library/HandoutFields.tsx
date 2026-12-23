"use client";

import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import type { FormValue } from "@/lib/handout-form";
import { AIM, LANGS, readingGrade } from "@/lib/handouts";
import type { Lang } from "@/lib/types";

/** The fields of a handout, for a new one and for a change. */
export function HandoutFields({ value, set }: { value: FormValue; set: (v: FormValue) => void }) {
  const put = (part: Partial<FormValue>) => set({ ...value, ...part });
  const section = (i: number, part: Partial<FormValue["sections"][number]>) => put({ sections: value.sections.map((s, k) => (k === i ? { ...s, ...part } : s)) });
  const grade = readingGrade(value);
  const words = value.sections.flatMap((s) => s.text.split(/\s+/)).filter(Boolean).length;
  return (
    <div className="flex flex-col gap-5">
      <Field label="Title" htmlFor="h-title">
        <Input id="h-title" value={value.title} maxLength={100} onChange={(e) => put({ title: e.target.value })} required />
      </Field>
      <Field label="Topic" htmlFor="h-topic" hint="One exact topic, for example: Ankle sprain, first days at home. M1 matches the visit with the title and the topic.">
        <Input id="h-topic" value={value.topic} maxLength={160} onChange={(e) => put({ topic: e.target.value })} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Language" htmlFor="h-language">
          <Select id="h-language" value={value.language} onChange={(e) => put({ language: e.target.value as Lang })}>
            {Object.entries(LANGS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="From age, years" htmlFor="h-from">
          <Input id="h-from" inputMode="numeric" value={value.fromYears} onChange={(e) => put({ fromYears: e.target.value })} />
        </Field>
        <Field label="and months" htmlFor="h-from-m">
          <Input id="h-from-m" inputMode="numeric" value={value.fromMonths} onChange={(e) => put({ fromMonths: e.target.value })} />
        </Field>
        <Field label="To age, years" htmlFor="h-to">
          <Input id="h-to" inputMode="numeric" value={value.toYears} onChange={(e) => put({ toYears: e.target.value })} placeholder="No limit" />
        </Field>
      </div>
      <Field label="Not for" htmlFor="h-not" hint="One per line, for example: Pregnant women. This is for the staff and for M1. It is not printed for the patient.">
        <Textarea id="h-not" rows={2} value={value.notFor} onChange={(e) => put({ notFor: e.target.value })} />
      </Field>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-[14px] font-medium">Text, in short sections. Every line is one point.</legend>
        {value.sections.map((s, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-[12px] border border-fog p-4">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[200px] flex-1">
                <Field label={`Heading ${i + 1}`} htmlFor={`h-head-${i}`}>
                  <Input id={`h-head-${i}`} value={s.heading} maxLength={80} onChange={(e) => section(i, { heading: e.target.value })} />
                </Field>
              </div>
              <Button size="sm" variant="ghost" aria-label={`Remove section ${i + 1}`} disabled={value.sections.length < 2 || Boolean(s.text.trim())} title={s.text.trim() ? "Empty the text first" : undefined} onClick={() => put({ sections: value.sections.filter((_, k) => k !== i) })}>
                Remove
              </Button>
            </div>
            <Field label={`Text of section ${i + 1}`} htmlFor={`h-text-${i}`}>
              <Textarea id={`h-text-${i}`} rows={5} lang={value.language} value={s.text} onChange={(e) => section(i, { text: e.target.value })} />
            </Field>
            <label className="flex gap-3 text-[14px]">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={s.help === true} onChange={(e) => section(i, { help: e.target.checked || undefined })} />
              <span>Section {i + 1} only says when to call or when to get care. The app then never shows its lines as a conflict.</span>
            </label>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-4">
          <Button size="sm" variant="secondary" disabled={value.sections.length >= 12} onClick={() => put({ sections: [...value.sections, { heading: "", text: "" }] })}>
            Add a section
          </Button>
          <p aria-live="polite" className="text-[14px]">
            {words} words. {grade === undefined ? (value.language === "en" ? "The reading level shows when there is text." : "The reading level is for English only.") : `Reading level: grade ${grade}. ${AIM}`}
          </p>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
        <Field label="Source" htmlFor="h-source" hint="Where the text comes from. It is printed in small type.">
          <Input id="h-source" value={value.source} maxLength={200} onChange={(e) => put({ source: e.target.value })} required />
        </Field>
        <Field label="Review date" htmlFor="h-review" hint="After this day, it cannot be used.">
          <Input id="h-review" type="date" value={value.reviewBy} onChange={(e) => put({ reviewBy: e.target.value })} required />
        </Field>
      </div>
      <label className="flex gap-3 text-[14px]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={value.sample} onChange={(e) => put({ sample: e.target.checked })} />
        <span>This is sample text of the kit. Every page and print then says &ldquo;Sample text, not reviewed by a clinician&rdquo;. Take the tick away only when you replaced the text with your clinic&apos;s own.</span>
      </label>
    </div>
  );
}
