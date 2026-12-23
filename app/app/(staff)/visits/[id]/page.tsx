import { notFound } from "next/navigation";
import { connection } from "next/server";
import { VisitPage } from "@/components/visit/VisitPage";
import { requirePageUser, visitFor } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { listUsers } from "@/lib/store";

export default async function Page(props: PageProps<"/visits/[id]">) {
  await connection();
  const user = await requirePageUser("clinician", "admin");
  const visit = await visitFor(user, (await props.params).id);
  if (!visit) notFound();
  const clinicians = (await listUsers("clinician")).map(({ id, name }) => ({ id, name }));
  return <VisitPage key={visit.id} initial={visit} role={user.role} userId={user.id} clinicians={clinicians} demo={isDemoMode()} />;
}
