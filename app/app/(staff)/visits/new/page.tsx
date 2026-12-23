import { connection } from "next/server";
import { PageHeading } from "@/components/ui/Card";
import { NewVisitForm } from "@/components/visit/NewVisitForm";
import { requirePageUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { listSamples } from "@/lib/samples";

export default async function NewVisitPage() {
  await connection();
  const user = await requirePageUser("clinician");
  return (
    <div className="flex flex-1 flex-col">
      <section className="mx-auto w-full max-w-[1200px] px-6 pt-10 pb-12">
        <PageHeading before="Add a" highlight="visit">
          Paste a visit note, add a file, or start with a made-up sample. You enter the age and the language: the app never guesses them.
        </PageHeading>
      </section>
      <section className="flex-1 bg-cream">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
          <NewVisitForm userId={user.id} samples={await listSamples()} demo={isDemoMode()} />
        </div>
      </section>
    </div>
  );
}
