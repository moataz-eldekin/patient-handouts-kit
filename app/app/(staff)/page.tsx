import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageHeading } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { WorkList } from "@/components/WorkList";
import { requirePageUser } from "@/lib/auth";
import { getLibrary, listVisits } from "@/lib/store";
import { workFor } from "@/lib/worklist";

export default async function HomePage() {
  await connection();
  const user = await requirePageUser();
  if (user.role === "editor") redirect("/library");
  const clinician = user.role === "clinician";
  return (
    <div className="flex flex-1 flex-col">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-6 pt-10 pb-12 md:flex-row md:items-end md:justify-between">
        <PageHeading before="Handouts for" highlight={clinician ? "your visits" : "every visit"}>
          {clinician ? "Add a visit note. M1 points at handouts from your clinic's library and at the lines that are the reason. You pick each one." : "You can read every visit. Only the clinicians of a visit can change it."}
        </PageHeading>
        {clinician ? <ButtonLink href="/visits/new">Add a visit</ButtonLink> : null}
      </section>
      <section className="flex-1 bg-cream">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-12 sm:px-6">
          <WorkList initial={workFor(user, await listVisits(), await getLibrary())} clinician={clinician} />
        </div>
      </section>
    </div>
  );
}
