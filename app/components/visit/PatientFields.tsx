"use client";

import { Field, Input, Select } from "@/components/ui/Field";
import { LANGS } from "@/lib/handouts";

export type PatientValue = { years: string; months: string; language: string };
/** The age and the language are always typed by a person. */
export function PatientFields({ value, set }: { value: PatientValue; set: (v: PatientValue) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[120px_120px_1fr]">
      <Field label="Age, years" htmlFor="p-years">
        <Input id="p-years" inputMode="numeric" value={value.years} onChange={(e) => set({ ...value, years: e.target.value })} />
      </Field>
      <Field label="and months" htmlFor="p-months">
        <Input id="p-months" inputMode="numeric" value={value.months} onChange={(e) => set({ ...value, months: e.target.value })} placeholder="0" />
      </Field>
      <Field label="Language the patient reads" htmlFor="p-language">
        <Select id="p-language" value={value.language} onChange={(e) => set({ ...value, language: e.target.value })}>
          <option value="" disabled>
            Choose
          </option>
          {Object.entries(LANGS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
