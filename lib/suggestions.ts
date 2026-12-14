import { db } from "@/lib/db";

// Distinct values already present in the database, used to power the
// auto-suggestions on the hire form (department, manager, role). Free
// text stays valid — these are hints, not restrictions.
export async function getHireSuggestions() {
  const rows = await db.newHire.findMany({
    select: { department: true, managerName: true, role: true },
    distinct: ["department", "managerName", "role"],
  });
  return {
    departments: [...new Set(rows.map((r) => r.department))].sort(),
    managers: [...new Set(rows.map((r) => r.managerName))].sort(),
    roles: [...new Set(rows.map((r) => r.role))].sort(),
  };
}

export type HireSuggestions = Awaited<ReturnType<typeof getHireSuggestions>>;
