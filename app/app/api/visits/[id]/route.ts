import { changeVisit, requireApiUser, requireVisit } from "@/lib/auth";
import { answer, patientInput, readJsonBody, Refusal } from "@/lib/http";
import { mayDelete, setPatient, setTeam } from "@/lib/pipeline";
import { deleteVisit, getUser } from "@/lib/store";

type Ctx = RouteContext<"/api/visits/[id]">;

/** GET /api/visits/<id>: the visit as this user may see it, with the state that the server has checked just now. */
export async function GET(_request: Request, ctx: Ctx) {
  return answer(async () => requireVisit((await ctx.params).id));
}

/** PATCH /api/visits/<id> {years, months, language, rev}: the patient's age and language. Or {person, on}: who may see and change this visit. An admin can do that too, for example when a clinician has left. */
export async function PATCH(request: Request, ctx: Ctx) {
  return answer(async () => {
    const { id } = await ctx.params;
    const body = await readJsonBody(request);
    if ("person" in body) {
      await requireApiUser("clinician", "admin");
      const person = await getUser(String(body.person));
      if (person?.role !== "clinician") throw new Refusal(400, { title: "Check the form", message: "Choose a clinician from the list." });
      return changeVisit(id, (v, _lib, user) => setTeam(v, person, body.on === true, user), "admin");
    }
    const patient = patientInput(body);
    return changeVisit(id, (v, _lib, user) => setPatient(v, { ...patient, rev: body.rev }, user));
  });
}

/** DELETE /api/visits/<id>: refused when a packet was ready to give, because the visit is then the record of it. */
export async function DELETE(_request: Request, ctx: Ctx) {
  return answer(async () => {
    const user = await requireApiUser("clinician");
    await deleteVisit((await ctx.params).id, (v) => {
      if (!v.team.some((t) => t.id === user.id)) throw new Refusal(404, { title: "Not found", message: "This visit does not exist, or you may not see it." });
      mayDelete(v);
    });
    return { deleted: true };
  });
}
