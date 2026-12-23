"use client";

import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { useLoose } from "@/lib/forms";

/** Text that this person typed and that is not saved, while its form is not on the page. For example: somebody else decided on the handout. */
export function Loose({ prefix, saved = [] }: { prefix: string; saved?: string[] }) {
  const { texts, remove } = useLoose(prefix);
  // A save that did go through after all needs no copy.
  const shown = texts.filter((t) => !saved.includes(t.words.trim()));
  if (!shown.length) return null;
  return (
    <section aria-label="Your text that is not saved" className="flex flex-col gap-3 rounded-[16px] border-2 border-ink bg-paper p-5 text-[14px] print:hidden">
      <h2 className="text-[16px] font-medium">Your text that is not saved</h2>
      <p className="text-graphite">You typed this, and it is not saved. Copy what you need, or open its form again. It stays here until you remove it or close this tab.</p>
      <ul className="flex flex-col gap-3">
        {shown.map((t) => (
          <li key={t.key} className="flex flex-col gap-2 border-t border-fog pt-3">
            <p className="font-medium">{t.about}</p>
            <p className="max-h-48 overflow-y-auto break-words whitespace-pre-wrap">{t.words}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={t.words} />
              <Button size="sm" variant="ghost" aria-label={`Remove: ${t.about}`} onClick={() => remove(t.key)}>
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
