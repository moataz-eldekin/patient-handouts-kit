"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { HandoutFields } from "@/components/library/HandoutFields";
import { Button } from "@/components/ui/Button";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import { asAppError, postJson } from "@/lib/client";
import { forgetFormKey, formKey, useDraft } from "@/lib/drafts";
import { EMPTY, type FormValue, toContent } from "@/lib/handout-form";
import type { AppError } from "@/lib/types";

const START = JSON.stringify(EMPTY);

export function NewHandoutForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [text, setText, forget] = useDraft(`${userId}:new-handout`, START);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const value = JSON.parse(text) as FormValue;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const content = toContent(value);
    try {
      const { id } = await postJson<{ id: string }>("/api/library", { ...content, clientKey: formKey(`${userId}:new-handout-key`, JSON.stringify(content)) });
      forget(text);
      forgetFormKey(`${userId}:new-handout-key`);
      router.push(`/library/${id}`);
    } catch (err) {
      setError(asAppError(err));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-6 rounded-[16px] bg-paper p-5 md:p-8">
      <HandoutFields value={value} set={(v) => setText(JSON.stringify(v))} />
      {error ? <ErrorNotice error={error} /> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving" : "Save the handout"}
        </Button>
        <p className="text-[14px] text-graphite">A clinician must approve it before it can be used.</p>
      </div>
    </form>
  );
}
