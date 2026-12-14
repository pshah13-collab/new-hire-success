"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Notice from "@/components/Notice";

// Turns a cross-hire pattern signal into the same accountable follow-up
// workflow as a per-hire flag: one click creates the playbook action on
// every affected hire, and it then flows through the existing act/verify
// loop (open actions on profiles, recovery measured on the Impact page).
export default function CreateFollowUpsButton({
  hireIds,
  title,
  detail,
  owner,
  dueInDays,
  label = "Create follow-ups",
}: {
  hireIds: string[];
  title: string;
  detail: string;
  owner: string;
  dueInDays: number;
  label?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    const dueDate = new Date(Date.now() + dueInDays * 86_400_000).toISOString();
    let ok = 0;
    let fail = 0;
    for (const id of hireIds) {
      try {
        const res = await fetch(`/api/hires/${id}/actions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, detail, owner, dueDate }),
        });
        if (res.ok) ok++;
        else fail++;
      } catch {
        fail++;
      }
    }
    setBusy(false);
    if (fail > 0) setError(`Created ${ok}, failed ${fail} — try again.`);
    else setDone(`Created ${ok} follow-up${ok === 1 ? "" : "s"}.`);
    router.refresh();
  }

  if (hireIds.length === 0) return null;

  return (
    <div className="mt-2 space-y-2">
      <button
        onClick={create}
        disabled={busy}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
      >
        {busy ? "Creating..." : `${label} (${hireIds.length} hire${hireIds.length === 1 ? "" : "s"})`}
      </button>
      {done && (
        <Notice kind="success" onDone={() => setDone(null)}>
          {done}
        </Notice>
      )}
      {error && (
        <Notice kind="error" onDone={() => setError(null)}>
          {error}
        </Notice>
      )}
    </div>
  );
}
