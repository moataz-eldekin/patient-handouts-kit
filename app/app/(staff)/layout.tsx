import { TopBar } from "@/components/TopBar";
import { getCurrentUser } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { NOT_SENT } from "@/lib/labels";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      <TopBar demo={isDemoMode()} user={user} />
      <main className="flex flex-1 flex-col">{children}</main>
      <footer className="mx-auto w-full max-w-[1200px] px-6 py-10 text-[14px] text-graphite print:hidden">
        Built on Sully M1. M1 points at handouts and lines, code checks what is exact, and a clinician picks every handout. The app writes no medical text. M1 can miss a handout or a conflict. {NOT_SENT}
      </footer>
    </>
  );
}
