import { changeVisit } from "@/lib/auth";
import { answer, readJsonBody, Refusal, textField } from "@/lib/http";
import { decide } from "@/lib/pipeline";

/** PUT {answer: "give", "no" or null, reason, confirmed, rev}: one decision on one handout. There is no route for more than one. */
export async function PUT(request: Request, ctx: RouteContext<"/api/visits/[id]/handouts/[handout]">) {
  return answer(async () => {
    const { id, handout } = await ctx.params;
    const body = await readJsonBody(request);
    const choice = body.answer;
    if (choice !== "give" && choice !== "no" && choice !== null) throw new Refusal(400, { title: "Check the form", message: "Choose to give it, or not." });
    const reason = textField(body.reason, "The reason", 300);
    return changeVisit(id, (v, lib, user) => decide(v, lib, handout, { answer: choice, reason, confirmed: body.confirmed === true, rev: body.rev }, user));
  });
}
