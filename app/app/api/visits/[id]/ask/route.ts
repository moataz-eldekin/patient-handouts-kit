import { after } from "next/server";
import { changeVisit } from "@/lib/auth";
import { answer } from "@/lib/http";
import { askAgain, runVisit } from "@/lib/pipeline";

export const maxDuration = 300;

/** POST: a person asks M1 to read the visit again. A packet that was ready goes back to draft. */
export async function POST(_request: Request, ctx: RouteContext<"/api/visits/[id]/ask">) {
  return answer(async () => {
    const { id } = await ctx.params;
    let run = "";
    const out = await changeVisit(id, (v, _lib, user) => void (run = askAgain(v, user)));
    after(() => runVisit(id, run));
    return out;
  });
}
