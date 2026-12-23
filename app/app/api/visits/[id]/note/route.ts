import { changeVisit } from "@/lib/auth";
import { answer, readJsonBody, textField } from "@/lib/http";
import { setNote } from "@/lib/pipeline";

/** PUT {text, rev}: the note for the patient, typed by the clinician. */
export async function PUT(request: Request, ctx: RouteContext<"/api/visits/[id]/note">) {
  return answer(async () => {
    const body = await readJsonBody(request);
    const text = textField(body.text, "The note", 1000).replace(/\r\n?/g, "\n");
    return changeVisit((await ctx.params).id, (v, _lib, user) => setNote(v, text, body.rev, user));
  });
}
