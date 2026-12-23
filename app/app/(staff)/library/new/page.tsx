import { connection } from "next/server";
import { NewHandoutForm } from "@/components/library/NewHandoutForm";
import { PageHeading } from "@/components/ui/Card";
import { requirePageUser } from "@/lib/auth";

export default async function NewHandoutPage() {
  await connection();
  const user = await requirePageUser("editor");
  return (
    <div className="flex flex-1 flex-col">
      <section className="mx-auto w-full max-w-[1200px] px-6 pt-10 pb-12">
        <PageHeading before="Add a" highlight="handout">
          Use your clinic&apos;s own text. Short sections, simple words, and one point per line.
        </PageHeading>
      </section>
      <section className="flex-1 bg-cream">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6">
          <NewHandoutForm userId={user.id} />
        </div>
      </section>
    </div>
  );
}
