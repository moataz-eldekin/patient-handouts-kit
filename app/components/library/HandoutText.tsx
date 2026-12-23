import { bodyLines } from "@/lib/handouts";
import type { HandoutContent } from "@/lib/types";

/** The text of a handout, line by line, exactly as saved. `marked` are line numbers that get a frame. `large` is for the packet. */
export function HandoutText({ content, marked = [], large = false }: { content: Pick<HandoutContent, "sections" | "language">; marked?: number[]; large?: boolean }) {
  // The same numbers as handoutLines(): the lines of all sections, counted from 1.
  const first = content.sections.map((_, i) => 1 + content.sections.slice(0, i).reduce((k, s) => k + bodyLines(s.text).length, 0));
  return (
    <div lang={content.language} className={`flex flex-col ${large ? "gap-5 text-[19px] leading-[1.5]" : "gap-3 text-[15px]"}`}>
      {content.sections.map((s, i) => (
        <section key={i} className="flex flex-col gap-1.5">
          <h3 className={`break-after-avoid break-words ${large ? "text-[22px] font-semibold" : "font-medium"}`}>{s.heading}</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {bodyLines(s.text).map((l, k) => (
              <li key={k} className={`break-inside-avoid break-words ${marked.includes(first[i] + k) ? "rounded-[4px] px-1 font-medium outline-2 outline-ink" : ""}`}>
                {l}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
