"use client";

import { ArrowRight, FileText, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { LocalTime } from "@/components/LocalDay";
import { NoAnswer } from "@/components/NoAnswer";
import { Badge } from "@/components/ui/Badge";
import { ageText, LANGS } from "@/lib/handouts";
import { NOT_CHECKED, packetLabel } from "@/lib/labels";
import { useLive } from "@/lib/live";
import type { VisitRow } from "@/lib/worklist";

const read = (a: unknown) => (a as { visits: VisitRow[] }).visits;
const every = (rows: VisitRow[]) => (rows.some((r) => r.running) ? 2000 : undefined);

export function WorkList({ initial, clinician }: { initial: VisitRow[]; clinician: boolean }) {
  const { data: rows, checked, problem, gone } = useLive("/api/visits", initial, read, { every });
  if (gone) return <NoAnswer problem={problem!} gone />;
  return (
    <>
      {problem ? <NoAnswer problem={problem} /> : null}
      <h2 className="text-[22px] font-medium tracking-[-0.02em]">Visits ({rows.length})</h2>
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {rows.map((v) => (
            <li key={v.id}>
              <Link href={`/visits/${v.id}`} className="flex flex-col gap-3 rounded-[16px] bg-paper p-5 hover:brightness-[0.98] md:flex-row md:items-center md:justify-between">
                <span className="flex min-w-0 items-start gap-3">
                  <FileText aria-hidden className="mt-1 h-5 w-5 shrink-0" strokeWidth={1.5} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[17px] font-medium break-words">{v.title}</span>
                    <span className="text-[13px] text-graphite">
                      {ageText(v.ageMonths)}, {LANGS[v.language]}. Added <LocalTime iso={v.createdAt} />. {v.team.join(", ")}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 flex-wrap items-center gap-2">
                  {v.running ? (
                    <Badge tone="outline">
                      <LoaderCircle aria-hidden className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                      M1 is reading
                    </Badge>
                  ) : null}
                  {v.notChecked ? <Badge tone="ink">{NOT_CHECKED}</Badge> : null}
                  <Badge tone={v.state === "ready" && checked ? "sky" : v.state === "draft" ? "outline" : "fog"}>{packetLabel(v, checked)}</Badge>
                  {v.state === "draft" && !v.running && v.toDecide ? <span className="text-[14px] text-graphite">{v.toDecide} to decide</span> : null}
                  <ArrowRight aria-hidden className="h-4 w-4" strokeWidth={1.5} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[16px] bg-paper p-6 text-graphite">{clinician ? "Nothing here yet. Add a visit, or start with a made-up sample." : "Nothing here yet. A clinician adds visits."}</p>
      )}
    </>
  );
}
