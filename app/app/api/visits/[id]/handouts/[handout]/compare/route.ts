import { after } from "next/server";
import { changeVisit } from "@/lib/auth";
import { answer } from "@/lib/http";
import { beginCompare, runCompare } from "@/lib/pipeline";

export const maxDuration = 300;

/** POST: a person asks M1 to compare one handout, which was added by hand, with the note. A packet that was ready goes back to draft. */
export async function POST(_request: Request, ctx: RouteContext<"/api/visits/[id]/handouts/[handout]/compare">) {
  return answer(async () => {
    const { id, handout } = await ctx.params;
    let work = "";
    const out = await changeVisit(id, (v, lib, user) => void (work = beginCompare(v, lib, handout, user)));
    after(() => runCompare(id, handout, work));
    return out;
  });
}
