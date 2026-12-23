import { changeVisit } from "@/lib/auth";
import { answer, readJsonBody } from "@/lib/http";
import { addByHand } from "@/lib/pipeline";

/** POST {handout}: puts an approved handout on the page. The clinician then decides on it, as on every other one. */
export async function POST(request: Request, ctx: RouteContext<"/api/visits/[id]/handouts">) {
  return answer(async () => {
    const { handout } = await readJsonBody(request);
    return changeVisit((await ctx.params).id, (v, lib, user) => addByHand(v, lib, handout, user));
  });
}
