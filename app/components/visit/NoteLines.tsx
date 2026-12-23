/** Lines of the note, word for word, with their numbers. */
export function NoteLines({ lines, marked = [], anchor = false }: { lines: { n: number; text: string }[]; marked?: number[]; anchor?: boolean }) {
  return (
    <ol className="flex flex-col gap-1.5">
      {lines.map((l) => (
        <li key={l.n} id={anchor ? `line-${l.n}` : undefined} className={`grid scroll-mt-20 grid-cols-[32px_1fr] gap-2 rounded-[4px] text-[15px] ${marked.includes(l.n) ? "bg-cream font-medium" : ""}`}>
          <span className="text-right text-[13px] leading-6 text-graphite">{l.n}</span>
          <span className="min-w-0 break-words">{l.text}</span>
        </li>
      ))}
    </ol>
  );
}
