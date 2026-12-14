// Shared onboarding helpers: the default checklist, the check-in
// schedule, and small date utilities used by the API and the seed.

export const CHECKIN_DAYS = [30, 60, 90] as const;

export type DefaultTask = {
  title: string;
  description: string;
  dueAfterDays: number;
  // Role-critical tasks: for high-stake hires, an overdue one here is a
  // risk signal. Routine tasks merely show as pending.
  critical: boolean;
};

// The checklist every new hire starts with. `dueAfterDays` is the
// number of days after the start date when the task should be done.
export const DEFAULT_TASKS: DefaultTask[] = [
  {
    title: "Sign offer & return paperwork",
    description: "Contract, tax forms and ID documents",
    dueAfterDays: 0,
    critical: false,
  },
  {
    title: "Laptop & account setup",
    description: "IT hands over equipment, logins are created",
    dueAfterDays: 1,
    critical: false,
  },
  {
    title: "Meet your manager 1:1",
    description: "Discuss role expectations and first-week goals",
    dueAfterDays: 2,
    critical: true,
  },
  {
    title: "Meet the team",
    description: "Introductions with immediate teammates",
    dueAfterDays: 3,
    critical: false,
  },
  {
    title: "Complete compliance training",
    description: "Security, privacy and code-of-conduct modules",
    dueAfterDays: 7,
    critical: false,
  },
  {
    title: "30-day goals set with manager",
    description: "Written goals agreed for the first month",
    dueAfterDays: 21,
    critical: true,
  },
  {
    title: "First solo task delivered",
    description: "Own a small piece of work end to end",
    dueAfterDays: 35,
    critical: true,
  },
  {
    title: "60-day goals review",
    description: "Check progress on 30-day goals, set the next milestone",
    dueAfterDays: 55,
    critical: true,
  },
  {
    title: "90-day review prep",
    description: "Self-review notes and feedback summary",
    dueAfterDays: 85,
    critical: true,
  },
];

// Custom tasks are classified by title: anything tied to leading or
// delivering the role (manager, leadership, goals, budget, hiring...)
// counts as critical; routine/administrative tasks do not.
const CRITICAL_TITLE_PATTERN =
  /manager|leadership|1:1|direct report|team goal|goal|budget|hiring|interview|strategy|stakeholder|solo task|deliver|review|onboard/i;

export function isCriticalTask(title: string): boolean {
  return CRITICAL_TITLE_PATTERN.test(title);
}

// The three questions every check-in asks, scored 1-5.
export const CHECKIN_QUESTIONS = [
  {
    field: "managerScore" as const,
    label: "My manager supports me well",
    short: "Manager",
  },
  {
    field: "teamScore" as const,
    label: "My teammates are friendly and helpful",
    short: "Teammates",
  },
  {
    field: "environmentScore" as const,
    label: "The work environment is good",
    short: "Environment",
  },
];

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Check-in dates land on start date + 30 / 60 / 90 days.
export function checkInDates(startDate: Date): { dayNumber: number; scheduledDate: Date }[] {
  return CHECKIN_DAYS.map((dayNumber) => ({
    dayNumber,
    scheduledDate: addDays(startDate, dayNumber),
  }));
}
