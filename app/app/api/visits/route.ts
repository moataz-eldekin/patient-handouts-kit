import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { isDemoMode, MAX_NOTE_BYTES, MAX_NOTE_CHARS, MAX_NOTE_LINES } from "@/lib/config";
import { answer, patientInput, Refusal, textField } from "@/lib/http";
import { cleanText, linesFromText } from "@/lib/lines";
import { beginRun, runVisit } from "@/lib/pipeline";
import { getSample, sampleText } from "@/lib/samples";
import { addVisit, getLibrary, listVisits } from "@/lib/store";
import type { Visit } from "@/lib/types";
import { readPdf, readText } from "@/lib/upload";
import { workFor } from "@/lib/worklist";

export const maxDuration = 300;
const bad = (message: string, status = 400) => new Refusal(status, { title: "Check the form", message });

/** GET /api/visits: the visits that this user may see. */
export async function GET() {
  return answer(async () => {
    const user = await requireApiUser("clinician", "admin");
    return { visits: workFor(user, await listVisits(), await getLibrary()) };
  });
}

/**
 * POST /api/visits (form data): adds a visit and starts the run. Answers at once; the page then reads the visit until it is done.
 *   sample  or  title, allowed ("yes"), years, months, language, and one of: text, file (.txt or text PDF)
 *   key: names this form, so a form that is sent again after a lost answer never adds a second visit
 */
export async function POST(request: Request) {
  return answer(async () => {
    const user = await requireApiUser("clinician");
    const form = await request.formData().catch(() => {
      throw bad("The form did not arrive in full. Add the visit again.");
    });
    const now = new Date().toISOString();
    const me = { id: user.id, name: user.name };
    const visit: Visit = {
      id: randomUUID(),
      clientKey: String(form.get("key") ?? "").slice(0, 80) || undefined,
      createdAt: now,
      updatedAt: now,
      version: 1,
      demo: isDemoMode(),
      title: "",
      createdBy: me,
      team: [me],
      sourceName: "",
      text: "",
      lines: [],
      ageMonths: 0,
      language: "en",
      patientRev: 0,
      readWith: [],
      unread: [],
      items: [],
      note: { text: "", rev: 0 },
      earlier: [],
      log: [{ at: now, by: user.name, byId: user.id, what: "Added the visit" }],
      calls: [],
    };
    const slug = String(form.get("sample") ?? "");
    if (slug) {
      const sample = await getSample(slug);
      if (!sample) throw bad("Choose a sample.");
      Object.assign(visit, { sample: slug, title: sample.title, sourceName: "Made-up sample", ageMonths: sample.ageMonths, language: sample.language, text: cleanText((await sampleText(slug)) ?? "") });
    } else {
      visit.title = textField(form.get("title"), "The title", 100, true);
      Object.assign(visit, patientInput({ years: form.get("years"), months: form.get("months"), language: form.get("language") }));
      if (form.get("allowed") !== "yes") throw bad("Confirm that you may use this note here.");
      visit.allowed = { by: user.name, at: now };
      const file = form.get("file");
      if (file instanceof File && file.size) {
        if (file.size > MAX_NOTE_BYTES) throw new Refusal(413, { title: "File too large", message: "Notes can be at most 5 MB." });
        const buf = Buffer.from(await file.arrayBuffer());
        const read = buf.subarray(0, 5).toString("latin1") === "%PDF-" ? await readPdf(buf) : readText(buf);
        if ("problem" in read) throw new Refusal(400, { title: "This file cannot be used", message: read.problem });
        visit.text = cleanText(read.text);
        visit.sourceName = file.name.slice(0, 120);
      } else {
        visit.text = cleanText(textField(form.get("text"), "The note", MAX_NOTE_CHARS, true));
        visit.sourceName = "Pasted text";
      }
    }
    visit.lines = linesFromText(visit.text);
    if (!visit.lines.length) throw bad("The note is empty.");
    if (visit.text.length > MAX_NOTE_CHARS) throw bad(`The note can be at most ${MAX_NOTE_CHARS} characters. It has ${visit.text.length}.`);
    if (visit.lines.length > MAX_NOTE_LINES) throw bad(`The note can have at most ${MAX_NOTE_LINES} lines. It has ${visit.lines.length}.`);
    const runId = beginRun(visit);
    const { visit: saved, added } = await addVisit(visit);
    if (added) after(() => runVisit(visit.id, runId));
    return { id: saved.id };
  });
}
