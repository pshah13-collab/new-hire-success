"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { HireStatus } from "@prisma/client";
import { assessRisk } from "@/lib/risk";
import { RiskBadge, StatusBadge, PriorityBadge } from "@/components/Badges";
import { fmtDate, fmtShortDate, daysOnBoard } from "@/lib/format";
import { leftReasonLabel } from "@/lib/labels";

export type HireRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  managerName: string;
  startDate: Date | string;
  status: HireStatus;
  highStake: boolean;
  leftDate: Date | string | null;
  leftReason: string | null;
  tasks: { completed: boolean; dueDate: Date | string; title: string }[];
  checkIns: {
    completed: boolean;
    dayNumber: number;
    managerScore?: number | null;
    teamScore?: number | null;
    environmentScore?: number | null;
  }[];
};

const select =
  "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100";

function distinct(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export default function HiresBrowser({ hires }: { hires: HireRow[] }) {
  const [search, setSearch] = useState("");
  const [manager, setManager] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");

  const managers = useMemo(() => distinct(hires.map((h) => h.managerName)), [hires]);
  const departments = useMemo(() => distinct(hires.map((h) => h.department)), [hires]);
  const roles = useMemo(() => distinct(hires.map((h) => h.role)), [hires]);

  const filtered = hires.filter((h) => {
    if (manager && h.managerName !== manager) return false;
    if (department && h.department !== department) return false;
    if (role && h.role !== role) return false;
    if (status && h.status !== status) return false;
    if (search) {
      const q = search.toLowerCase();
      const haystack = `${h.name} ${h.email} ${h.role} ${h.department} ${h.managerName}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  const hasFilters = Boolean(search || manager || department || role || status);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, role..."
          className="min-w-48 flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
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
        <select className={select} value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="">All roles</option>
          {roles.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value={HireStatus.ACTIVE}>Active</option>
          <option value={HireStatus.COMPLETED}>Completed 90 days</option>
          <option value={HireStatus.LEFT}>Left</option>
        </select>
        <span className="ml-auto whitespace-nowrap text-xs text-slate-500">
          {filtered.length} of {hires.length} hires
        </span>
        {hasFilters && (
          <button
            onClick={() => {
              setSearch("");
              setManager("");
              setDepartment("");
              setRole("");
              setStatus("");
            }}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Clear
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Hire</th>
              <th className="hidden px-5 py-3 md:table-cell">Role</th>
              <th className="hidden px-5 py-3 lg:table-cell">Manager</th>
              <th className="px-5 py-3">Started</th>
              <th className="px-5 py-3">Tasks</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                  {hires.length === 0
                    ? "No hires yet — add your first one with the button above."
                    : "No hires match these filters."}
                </td>
              </tr>
            )}
            {filtered.map((hire) => {
              const risk = assessRisk(hire);
              const done = hire.tasks.filter((t) => t.completed).length;
              return (
                <tr key={hire.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link href={`/hires/${hire.id}`} className="font-medium text-sky-700 hover:underline">
                      {hire.name}
                    </Link>
                    <p className="text-xs text-slate-500">{hire.email}</p>
                  </td>
                  <td className="hidden px-5 py-3 md:table-cell">
                    <p className="text-slate-700">{hire.role}</p>
                    <p className="text-xs text-slate-500">{hire.department}</p>
                  </td>
                  <td className="hidden px-5 py-3 text-slate-600 lg:table-cell">{hire.managerName}</td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700">{fmtDate(hire.startDate)}</p>
                    <p className="text-xs text-slate-500">day {daysOnBoard(hire.startDate)}</p>
                  </td>
                  <td className="px-5 py-3 text-slate-600">
                    {done}/{hire.tasks.length}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={hire.status} />
                    <PriorityBadge highStake={hire.highStake} />
                    {hire.status === HireStatus.LEFT && (
                      <p className="mt-1 text-xs text-slate-400">
                        {leftReasonLabel(hire.leftReason)}
                        {hire.leftDate ? ` · ${fmtShortDate(hire.leftDate)}` : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <RiskBadge atRisk={risk.atRisk && hire.status === HireStatus.ACTIVE} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
