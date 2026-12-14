import Link from "next/link";
import { Suspense } from "react";
import { db } from "@/lib/db";
import AddHireToggle from "@/components/AddHireToggle";
import HiresBrowser, { type HireRow } from "@/components/HiresBrowser";
import Notice from "@/components/Notice";
import { getHireSuggestions } from "@/lib/suggestions";

export default function HiresPage({
  searchParams,
}: {
  searchParams: Promise<{ removed?: string }>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hires</h1>
        </div>
        <Suspense fallback={null}>
          <AddHireControls />
        </Suspense>
      </div>
      <Suspense fallback={null}>
        <RemovedNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-slate-200" />}>
        <HiresTable />
      </Suspense>
    </div>
  );
}

async function RemovedNotice({
  searchParams,
}: {
  searchParams: Promise<{ removed?: string }>;
}) {
  const { removed } = await searchParams;
  if (!removed) return null;
  return (
    <Notice kind="success">
      Hire removed, along with their tasks, check-ins and action plan.
    </Notice>
  );
}

async function AddHireControls() {
  const suggestions = await getHireSuggestions();
  return <AddHireToggle suggestions={suggestions} />;
}

async function HiresTable() {
  const hires = await db.newHire.findMany({
    include: {
      tasks: { orderBy: { dueDate: "asc" } },
      checkIns: { orderBy: { dayNumber: "asc" } },
    },
    orderBy: { startDate: "asc" },
  });

  const rows: HireRow[] = hires.map((h) => ({
    id: h.id,
    name: h.name,
    email: h.email,
    role: h.role,
    department: h.department,
    managerName: h.managerName,
    startDate: h.startDate,
    status: h.status,
    highStake: h.highStake,
    leftDate: h.leftDate,
    leftReason: h.leftReason,
    tasks: h.tasks.map((t) => ({
      completed: t.completed,
      dueDate: t.dueDate,
      title: t.title,
      critical: t.critical,
    })),
    checkIns: h.checkIns.map((c) => ({
      completed: c.completed,
      dayNumber: c.dayNumber,
      managerScore: c.managerScore,
      teamScore: c.teamScore,
      environmentScore: c.environmentScore,
    })),
  }));

  return <HiresBrowser hires={rows} />;
}
