import { requireApiUser } from "@/lib/auth";
import { answer, readJsonBody, Refusal } from "@/lib/http";
import { approve, editHandout, handoutInput, handoutView, withdraw } from "@/lib/library";
import { getLibrary, updateHandout } from "@/lib/store";

type Ctx = RouteContext<"/api/library/[id]">;

/** GET /api/library/<id>: the handout with all its versions. */
export async function GET(_request: Request, ctx: Ctx) {
  return answer(async () => {
    await requireApiUser();
    const { id } = await ctx.params;
    const h = (await getLibrary()).handouts.find((x) => x.id === id);
    if (!h) throw new Refusal(404, { title: "Not found", message: "This handout does not exist." });
    return { handout: handoutView(h) };
  });
}

/** PUT /api/library/<id> {…the handout, from}: a new version. `from` is the version that the editor started from. */
export async function PUT(request: Request, ctx: Ctx) {
  return answer(async () => {
    const user = await requireApiUser("editor");
    const body = await readJsonBody(request);
    const content = handoutInput(body);
    return { handout: handoutView((await updateHandout((await ctx.params).id, (h) => editHandout(h, content, body.from, user))).handout) };
  });
}

/** POST /api/library/<id> {action: "approve" or "withdraw", n}: a clinician approves version n, or takes the approval back. */
export async function POST(request: Request, ctx: Ctx) {
  return answer(async () => {
    const user = await requireApiUser("clinician");
    const { action, n } = await readJsonBody(request);
    if (action !== "approve" && action !== "withdraw") throw new Refusal(400, { title: "Check the request", message: "Unknown action." });
    return { handout: handoutView((await updateHandout((await ctx.params).id, (h) => (action === "approve" ? approve : withdraw)(h, n, user))).handout) };
  });
}
