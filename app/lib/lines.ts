/**
 * From a note to numbered lines, and back. Plain code, used by the server and the browser.
 *
 * Every line of a note that the app shows goes through `lineText()`: it takes a line number and reads the words from the note
 * itself. No text that M1 wrote is ever shown as something in the note.
 */
import type { Line } from "./types";

const LONGEST_LINE = 500;
/** A text that was wrapped (as in a PDF) has lines of about this many characters or more. */
const WRAPPED = 60;
const TITLE = /^(mr|mrs|ms|dr|st|no|vs|approx)\.$/i;
const LIST_NUMBER = /^\(?\d{1,2}[.)]$/;

/** The text of a note as it is kept: one kind of line end, and no control characters. */
export function cleanText(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?|\f|\u2028|\u2029/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000E-\u001F\u007F]/g, " ")
    .trim();
}

/**
 * A note as lines: one sentence each, and a new line where the text has one. A sentence that was wrapped at the end of a full line
 * (as in a PDF) stays together. A short line without a full stop, as in dictated text or a list, is a line of its own. Every character that is not a space is in exactly one line.
 */
export function linesFromText(text: string): Line[] {
  const lines: Line[] = [];
  let from = -1;
  const width = Math.max(...text.split("\n").map((l) => l.trim().length));
  /** The line that ends at `i` was full: the next word would not have fitted any more. */
  const wrapped = (i: number) => {
    const line = text.slice(text.lastIndexOf("\n", i - 1) + 1, i).trim();
    const word = /^\s*(\S+)/.exec(text.slice(i + 1, i + 80))?.[1] ?? "";
    return width >= WRAPPED && line.length + 1 + word.length > width * 0.85;
  };
  const close = (to: number) => {
    let end = to;
    while (end > from && /\s/.test(text[end - 1])) end--;
    if (from >= 0 && end > from) lines.push({ n: lines.length + 1, from, to: end });
    from = -1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (from < 0) {
      if (/\s/.test(c)) continue;
      from = i;
    }
    if (c === "\n") {
      const runsOn = !/[.?!:;]\s*$/.test(text.slice(from, i)) && /^[ \t]*[a-z]/.test(text.slice(i + 1, i + 80)) && wrapped(i);
      if (!runsOn) close(i);
      continue;
    }
    if (/\s/.test(c)) {
      const soFar = text.slice(from, i);
      const last = /\S+$/.exec(soFar)?.[0] ?? "";
      const next = /^\s*(\S?)/.exec(text.slice(i, i + 80))?.[1] ?? "";
      const sentenceEnds = /[.?!]["')\]]*$/.test(last) && !TITLE.test(last) && !LIST_NUMBER.test(soFar) && !/[a-z]/.test(next);
      if (sentenceEnds || i - from >= LONGEST_LINE) close(i);
    }
  }
  if (from >= 0) close(text.length);
  return lines;
}

/** One line, read from the note. Undefined when the line does not exist. A line end inside a sentence is shown as a space. */
export function lineText(v: { text: string; lines: Line[] }, n: number): string | undefined {
  const line = v.lines.find((l) => l.n === n);
  return line && v.text.slice(line.from, line.to).replace(/\s+/g, " ");
}

export const shownLines = (v: { text: string; lines: Line[] }, list: number[]): { n: number; text: string }[] => list.map((n) => ({ n, text: lineText(v, n)! }));
