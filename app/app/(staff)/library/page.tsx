import { connection } from "next/server";
import { LibraryTable } from "@/components/library/LibraryTable";
import { PageHeading } from "@/components/ui/Card";
import { requirePageUser } from "@/lib/auth";
import { libraryList } from "@/lib/library";
import { getLibrary } from "@/lib/store";

export default async function LibraryPage() {
  await connection();
  const user = await requirePageUser();
  return (
    <div className="flex flex-1 flex-col">
      <section className="mx-auto w-full max-w-[1200px] px-6 pt-10 pb-12">
        <PageHeading before="Your clinic's handout" highlight="library">
          {user.role === "editor" ? "You write the handouts. A clinician approves each version." : "Only a handout that a clinician approved, and that is not past its review date, can be suggested or given."}
        </PageHeading>
      </section>
      <section className="flex-1 bg-cream">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-12 sm:px-6">
          <LibraryTable initial={libraryList(await getLibrary())} />
        </div>
      </section>
    </div>
  );
}
