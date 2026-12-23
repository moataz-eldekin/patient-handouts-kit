import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PrintView } from "@/components/visit/PrintView";
import { requirePageUser, visitFor } from "@/lib/auth";
import { getClinic } from "@/lib/clinic";
import { NOT_CONFIRMED_LABEL } from "@/lib/labels";

/** The browser keeps this title with an old copy of the page, so it never says that a packet is ready. PrintView sets the real one. */
export async function generateMetadata(props: PageProps<"/print/[id]">): Promise<Metadata> {
  const visit = await visitFor(await requirePageUser("clinician", "admin"), (await props.params).id);
  return { title: visit ? `${NOT_CONFIRMED_LABEL}: ${visit.title}` : "Not found" };
}

/** /print/<id>: the packet as it is now. /print/<id>?earlier=1: the first packet that was taken back. */
export default async function PrintPage(props: PageProps<"/print/[id]">) {
  await connection();
  const visit = await visitFor(await requirePageUser("clinician", "admin"), (await props.params).id);
  if (!visit) notFound();
  const { earlier } = await props.searchParams;
  return <PrintView key={visit.id} initial={visit} clinic={getClinic()} earlier={typeof earlier === "string" && /^\d{1,4}$/.test(earlier) && Number(earlier) > 0 ? Number(earlier) : undefined} />;
}
