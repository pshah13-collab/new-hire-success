"use client";

import { useEffect } from "react";

export default function Notice({
  kind,
  children,
  onDone,
}: {
  kind: "success" | "error";
  children: React.ReactNode;
  onDone?: () => void;
}) {
  useEffect(() => {
    if (!onDone) return;
    const timer = setTimeout(onDone, 4000);
    return () => clearTimeout(timer);
  }, [onDone]);

  const style =
    kind === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : "border-red-200 bg-red-50 text-red-700";

  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-md border px-3 py-2 text-sm ${style}`}
    >
      <span aria-hidden="true">{kind === "success" ? "✓" : "✕"}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  );
}
