/** What a file may be, and how its text is read. */
const BROKEN = "\uFFFD";
const SAVE_AGAIN = "Open it in your text program and save it again as UTF-8, or copy the text and paste it here.";
/** The text of a text file. A letter that cannot be read for certain refuses the file: a broken letter can change what a note says. */
export function readText(buf: Buffer): { text: string } | { problem: string } {
  const from = buf[0] === 0xff && buf[1] === 0xfe ? "utf-16le" : buf[0] === 0xfe && buf[1] === 0xff ? "utf-16be" : "utf-8";
  let text: string;
  try {
    text = new TextDecoder(from, { fatal: true }).decode(buf);
  } catch {
    return { problem: `This text file is not saved as UTF-8, so the app cannot read every letter for certain. ${SAVE_AGAIN}` };
  }
  if (text.includes("\0")) return { problem: "Use a .txt file or a PDF with text, or paste the note." };
  if (text.includes(BROKEN)) return { problem: `This text file has broken letters in it (${BROKEN}). They were lost before the file came here. Use the first version of the text. ${SAVE_AGAIN}` };
  return { text };
}

/** The text of a PDF, read from its own text layer. A page without text (a scan) is refused: nobody should think that it was read. */
export async function readPdf(buf: Buffer): Promise<{ text: string } | { problem: string }> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      const text = linesFrom(items as TextItem[]);
      if (text.replace(/\s/g, "").length < 20) return { problem: `Page ${i} has no text. It is probably a scan or empty. This app reads PDF files with text only, so paste the text, or save the PDF without that page.` };
      if (text.includes(BROKEN)) return { problem: `Page ${i} has letters that cannot be read from the file. Copy the text and paste it here, and check it.` };
      pages.push(text);
    }
    return { text: pages.join("\n") };
  } catch {
    return { problem: "This PDF could not be opened. It may be damaged or locked with a password." };
  } finally {
    await task.destroy().catch(() => undefined);
  }
}

type TextItem = { str?: string; hasEOL?: boolean; transform?: number[] };
/** Joins the pieces of a page into lines, with each piece's end-of-line mark and its height on the page. */
function linesFrom(items: TextItem[]): string {
  let out = "";
  let lastY: number | undefined;
  for (const it of items) {
    if (typeof it.str !== "string") continue;
    const y = it.transform?.[5];
    if (lastY !== undefined && y !== undefined && Math.abs(y - lastY) > 2 && !out.endsWith("\n")) out += "\n";
    out += it.str;
    if (it.hasEOL) out += "\n";
    lastY = y;
  }
  return out.replace(/[ \t]+\n/g, "\n").trim();
}
