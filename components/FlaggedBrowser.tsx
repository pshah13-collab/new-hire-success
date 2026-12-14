"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HireStatus } from "@prisma/client";
import { OUTCOME_LABELS, type OutcomeStatus } from "@/lib/outcome";
import { leftReasonLabel } from "@/lib/labels";
import { PriorityBadge } from "@/components/Badges";
import { fmtDate, fmtShortDate, daysOnBoard } from "@/lib/format";

export type FlaggedRow = {
  id: string;
  name: string;
  role: string;
  department: string;
  managerName: string;
  startDate: Date | string;
  status: HireStatus;
  highStake: boolean;
  leftDate: Date | string | null;
  leftReason: string | null;
  flagDay: number | null;
  flaggedByTasks: boolean;
  outcome: OutcomeStatus;
  followUp: "done" | "open" | "none";
  actionsCount: number;
  doneCheckIns: { id: string; dayNumber: number; avg: number | null }[];
  nextCheckIn: { dayNumber: number; scheduledDate: Date | string } | null;
};

const outcomeBadgeStyles: Record<OutcomeStatus, string> = {
  healthy: "bg-slate-100 text-slate-500",
  recovered: "bg-emerald-100 text-emerald-700",
  "self-recovered": "bg-emerald-50 text-emerald-600 border border-emerald-200",
  "not-improved": "bg-red-100 text-red-700",
  pending: "bg-sky-100 text-sky-700",
  unsupported: "bg-amber-100 text-amber-700",
  left: "bg-slate-200 text-slate-700",
};

const select =
  "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100";

function distinct(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

const FOLLOW_UP_LABELS: Record<"done" | "open" | "none", string> = {
  done: "Follow-up done",
  open: "Follow-up open",
  none: "No follow-up yet",
};

export default function FlaggedBrowser({ rows }: { rows: FlaggedRow[] }) {
  const [search, setSearch] = useState("");
  const [manager, setManager] = useState("");
  const [department, setDepartment] = useState("");
  const [outcome, setOutcome] = useState("");
  const [followUp, setFollowUp] = useState("");

  const managers = useMemo(() => distinct(rows.map((r) => r.managerName)), [rows]);
  const departments = useMemo(() => distinct(rows.map((r) => r.department)), [rows]);
  const outcomes = useMemo(
    () => [...new Set(rows.map((r) => r.outcome))].sort(
      (a, b) => OUTCOME_LABELS[a].localeCompare(OUTCOME_LABELS[b])
    ),
    [rows]
  );
  const followUps = useMemo(
    () => [...new Set(rows.map((r) => r.followUp))].sort(
      (a, b) => FOLLOW_UP_LABELS[a].localeCompare(FOLLOW_UP_LABELS[b])
    ),
    [rows]
  );

  const filtered = rows.filter((r) => {
    if (manager && r.managerName !== manager) return false;
    if (department && r.department !== department) return false;
    if (outcome && r.outcome !== outcome) return false;
    if (followUp && r.followUp !== followUp) return false;
    if (search) {
      const q = search.toLowerCase();
      const haystack = `${r.name} ${r.role} ${r.department} ${r.managerName}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const hasFilters = Boolean(search || manager || department || outcome || followUp);

  return (
    <div>
      <header className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-5 py-4">
        <h2 className="font-semibold">Flagged hires</h2>
        <span className="text-xs text-slate-500">
          {filtered.length} of {rows.length}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, role..."
            className="w-40 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
          <select className={select} value={manager} onChange={(e) => setManager(e.target.value)} aria-label="Filter by manager">
            <option value="">All managers</option>
            {managers.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select className={select} value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select className={select} value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Filter by outcome">
            <option value="">All outcomes</option>
            {outcomes.map((o) => (
              <option key={o} value={o}>{OUTCOME_LABELS[o]}</option>
            ))}
          </select>
          <select className={select} value={followUp} onChange={(e) => setFollowUp(e.target.value)} aria-label="Filter by follow-up state">
            <option value="">All follow-ups</option>
            {followUps.map((f) => (
              <option key={f} value={f}>{FOLLOW_UP_LABELS[f]}</option>
            ))}
          </select>
          {hasFilters && (
            <button
              onClick={() => {
                setSearch("");
                setManager("");
                setDepartment("");
                setOutcome("");
                setFollowUp("");
              }}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
          )}
        </div>
      </header>

      <ul className="divide-y divide-slate-100">
        {filtered.length === 0 && (
          <li className="px-5 py-6 text-sm text-slate-500">
            {rows.length === 0 ? "No flagged hires yet." : "No flagged hires match these filters."}
          </li>
        )}
        {filtered.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/hires/${r.id}`} className="text-sm font-medium text-sky-700 hover:underline">
                  {r.name}
                </Link>
                <PriorityBadge highStake={r.highStake} />
                <span className="text-xs text-slate-500">
                  {r.role} · day {daysOnBoard(r.startDate)}
                  {r.status === HireStatus.LEFT && r.leftDate
                    ? ` · left ${fmtDate(r.leftDate)} (${leftReasonLabel(r.leftReason)})`
                    : ""}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Warning sign:{" "}
                {r.flagDay != null ? `day ${r.flagDay} check-in scores` : "2+ overdue tasks"}
                {r.flagDay != null && r.flaggedByTasks ? " + 2+ overdue tasks" : ""}
              </p>
              {r.status === HireStatus.LEFT && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {r.actionsCount > 0
                    ? `${r.actionsCount} follow-up${r.actionsCount === 1 ? "" : "s"} attempted before they left`
                    : "No follow-ups attempted before they left"}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {r.doneCheckIns.map((c) => {
                const avg = c.avg;
                const color =
                  avg == null
                    ? "bg-slate-100 text-slate-400"
                    : avg <= 2
                      ? "bg-red-100 text-red-700"
                      : avg <= 3
                        ? "bg-amber-100 text-amber-700"
                        : "bg-emerald-100 text-emerald-700";
                return (
                  <span key={c.id} className={`rounded-md px-2 py-0.5 text-xs font-semibold ${color}`}>
                    D{c.dayNumber}: {avg?.toFixed(1)}
                  </span>
                );
              })}
              {r.nextCheckIn && (
                <span className="rounded-md bg-slate-50 px-2 py-0.5 text-xs text-slate-400">
                  D{r.nextCheckIn.dayNumber} {fmtShortDate(r.nextCheckIn.scheduledDate)}
                </span>
              )}
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${outcomeBadgeStyles[r.outcome]}`}>
                {OUTCOME_LABELS[r.outcome]}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
