import { requireApiUser } from "@/lib/auth";
import { answer, readJsonBody } from "@/lib/http";
import { addHandout, handoutInput, libraryList } from "@/lib/library";
import { getLibrary, updateLibrary } from "@/lib/store";

/** GET /api/library: every handout, without its text. */
export async function GET() {
  return answer(async () => {
    await requireApiUser();
    return { library: libraryList(await getLibrary()) };
  });
}

/** POST /api/library {…the handout, clientKey}: an editor adds a handout. It cannot be used before a clinician approves it. */
export async function POST(request: Request) {
  return answer(async () => {
    const user = await requireApiUser("editor");
    const body = await readJsonBody(request);
    const content = handoutInput(body);
    const key = typeof body.clientKey === "string" ? body.clientKey.slice(0, 80) : undefined;
    return { id: (await updateLibrary((lib) => addHandout(lib, content, key, user))).result.id };
  });
}
