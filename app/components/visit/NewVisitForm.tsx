"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PatientFields } from "@/components/visit/PatientFields";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { api, asAppError } from "@/lib/client";
import { forgetFormKey, formKey, useDraft } from "@/lib/drafts";
import { ageText, LANGS } from "@/lib/handouts";
import type { Sample } from "@/lib/samples";
import type { AppError } from "@/lib/types";

const KINDS = { sample: "A made-up sample", note: "Your own note" };
type Kind = keyof typeof KINDS;
/** The language starts empty: a person picks it. */
const NOBODY = JSON.stringify({ years: "", months: "", language: "" });

export function NewVisitForm({ userId, samples, demo }: { userId: string; samples: Sample[]; demo: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("sample");
  const [slug, setSlug] = useState(samples[0]?.slug ?? "");
  const [title, setTitle, forgetTitle] = useDraft(`${userId}:new-visit-title`);
  const [text, setText, forgetText] = useDraft(`${userId}:new-visit-text`);
  const [patient, setPatient, forgetPatient] = useDraft(`${userId}:new-visit-patient`, NOBODY);
  const [file, setFile] = useState<File | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const who = JSON.parse(patient) as { years: string; months: string; language: string };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    if (kind === "sample") form.set("sample", slug);
    else {
      form.set("title", title);
      for (const [k, v] of Object.entries(who)) form.set(k, v);
      if (allowed) form.set("allowed", "yes");
      if (file) form.set("file", file);
      else form.set("text", text);
    }
    const keyName = `${userId}:new-visit-key`;
    form.set("key", formKey(keyName, JSON.stringify([...form.entries()].map(([k, v]) => [k, v instanceof File ? [v.name, v.size, v.lastModified] : v]))));
    try {
      const { id } = await api<{ id: string }>("/api/visits", { method: "POST", body: form }, 60_000);
      forgetFormKey(keyName);
      if (kind === "note") {
        forgetTitle(title);
        forgetPatient(patient);
        if (!file) forgetText(text);
      }
      router.push(`/visits/${id}`);
    } catch (err) {
      setError(asAppError(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-6 rounded-[16px] bg-paper p-5 md:p-8">
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-[14px] font-medium">What do you want to add?</legend>
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <label key={k} className={`cursor-pointer rounded-full border px-5 py-2.5 text-[15px] font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink ${kind === k ? "border-ink bg-cream" : "border-fog"}`}>
              <input type="radio" name="kind" className="sr-only" checked={kind === k} onChange={() => setKind(k)} />
              {KINDS[k]}
            </label>
          ))}
        </fieldset>
        {kind === "sample" ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[14px] font-medium">Samples. The people and the notes are made up.</legend>
            {samples.map((s) => (
              <label key={s.slug} className={`flex cursor-pointer gap-3 rounded-[12px] border p-4 has-focus-visible:outline-2 has-focus-visible:outline-ink ${slug === s.slug ? "border-ink bg-cream" : "border-fog hover:bg-cream/60"}`}>
                <input type="radio" name="sample" className="mt-1 h-4 w-4 shrink-0 accent-ink" checked={slug === s.slug} onChange={() => setSlug(s.slug)} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[16px] font-medium">{s.title}</span>
                  <span className="text-[14px] text-graphite">{s.about}</span>
                  <span className="text-[13px] text-graphite">
                    {ageText(s.ageMonths)}, {LANGS[s.language]}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <div className="flex flex-col gap-5">
            {demo ? <ErrorNotice error={{ title: "Demo mode", message: 'Without Sully keys, M1 cannot read your note. You can add it, and the page will say "Not checked, a person must read it". You can still add handouts by hand.' }} /> : null}
            <Field label="Title" htmlFor="title" hint="Do not put a patient's name in the title.">
              <Input id="title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="For example: Visit on December 23, room 3" />
            </Field>
            <PatientFields value={who} set={(v) => setPatient(JSON.stringify(v))} />
            <Field label="Paste the visit note" htmlFor="text">
              <Textarea id="text" rows={12} value={text} disabled={Boolean(file)} onChange={(e) => setText(e.target.value)} />
            </Field>
            <Field label="Or add a file" htmlFor="file" hint="A .txt file or a PDF with text, at most 5 MB. A scan does not work.">
              <Input id="file" type="file" accept=".txt,.pdf,text/plain,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </Field>
            {file ? <p className="text-[14px] text-graphite">The app uses the file {file.name}, not the text above.</p> : null}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-6">
        <section aria-labelledby="notice" className="flex flex-col gap-3 rounded-[16px] bg-paper p-6 text-[14px]">
          <h2 id="notice" className="text-[16px] font-medium">
            Before you add a real note
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-graphite">
            <li>The note, the age, and the approved handouts go to Sully M1.</li>
            <li>The visit stays on this server until you delete it. After a packet was ready to give, it stays as the record.</li>
            <li>The handouts of this kit are samples. Use your clinic&apos;s own approved handouts for real patients.</li>
          </ul>
          {kind === "sample" ? (
            <p>The samples are made up, so they need no permission.{demo ? " M1's answers are saved from a live run, so this costs nothing." : " This asks M1 live, for about 3 cents."}</p>
          ) : (
            <label className="flex gap-3 rounded-[12px] bg-cream p-3">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-ink" checked={allowed} onChange={(e) => setAllowed(e.target.checked)} />
              <span>We are allowed to use this note here and to send it to Sully.</span>
            </label>
          )}
        </section>
        {error ? <ErrorNotice error={error} /> : null}
        <Button type="submit" disabled={busy}>
          {busy ? <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : null}
          {busy ? "Adding" : kind === "note" ? "Add the visit" : "Add the sample"}
        </Button>
      </div>
    </form>
  );
}
