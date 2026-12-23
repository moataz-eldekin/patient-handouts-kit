import { changeVisit } from "@/lib/auth";
import { answer, readJsonBody } from "@/lib/http";
import { backToDraft, makeReady } from "@/lib/pipeline";

type Ctx = RouteContext<"/api/visits/[id]/ready">;

/** POST {saw, read}: refused when anything is different from what the clinician saw, and until every handout is decided. */
export async function POST(request: Request, ctx: Ctx) {
  return answer(async () => {
    const { saw, read } = await readJsonBody(request);
    return changeVisit((await ctx.params).id, (v, lib, user) => makeReady(v, lib, { saw, read }, user));
  });
}

/** DELETE: takes the packet back to draft. */
export async function DELETE(_request: Request, ctx: Ctx) {
  return answer(async () => changeVisit((await ctx.params).id, (v, _lib, user) => backToDraft(v, user)));
}
