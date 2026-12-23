import { notFound } from "next/navigation";
import { connection } from "next/server";
import { HandoutPage } from "@/components/library/HandoutPage";
import { requirePageUser } from "@/lib/auth";
import { handoutView } from "@/lib/library";
import { getLibrary } from "@/lib/store";

export default async function Page(props: PageProps<"/library/[id]">) {
  await connection();
  const user = await requirePageUser();
  const { id } = await props.params;
  const h = (await getLibrary()).handouts.find((x) => x.id === id);
  if (!h) notFound();
  return <HandoutPage key={h.id} initial={handoutView(h)} role={user.role} userId={user.id} />;
}
