// Automatic at-risk detection, computed from live data (never stored),
// so the flag updates itself the moment a check-in is recorded or a
// task goes overdue.
//
// A hire is AT RISK when either:
//  1. The most recent completed check-in scored 2 or below on any of the
//     three questions (manager, teammates, work environment). Only the
//     newest check-in counts, so a healthy day-60 clears a bad day-30.
//  2. Two or more onboarding tasks are past their due date and not done.
//
// Follow-up actions (see lib/ai) are the fix path: the flag naturally
// clears once the newest signals are healthy and the outstanding tasks
// are done.

export const LOW_SCORE_THRESHOLD = 2;
export const OVERDUE_TASK_THRESHOLD = 2;
// A task or action that just passed its due date is not a signal yet —
// everyone gets a short grace window (e.g. a hire added today is not
// flagged for paperwork due today) before it counts as overdue.
export const OVERDUE_GRACE_DAYS = 2;
// High-stake roles (leads, managers, hard-to-replace skills) are held to
// a stricter bar — a middling 3/5 counts as a warning and a single
// overdue task is enough to flag.
export const HIGH_STAKE_SCORE_THRESHOLD = 3;
export const HIGH_STAKE_OVERDUE_THRESHOLD = 1;
// Roles treated as high-stake by default (leads, managers, heads,
// directors, principals, architects). The hire form sets the flag
// explicitly; the API and seed fall back to this pattern.
export const HIGH_STAKE_ROLE_PATTERN =
  /lead|manager|head|director|principal|architect/i;

// Minimal shape so the logic works on Prisma results and JSON alike.
export type RiskTask = {
  completed: boolean;
  dueDate: Date | string;
  title: string;
  // role-critical tasks (lib/onboarding) — for high-stake hires, only
  // these count as overdue risk signals; routine tasks show as pending
  critical?: boolean;
};

export type RiskCheckIn = {
  dayNumber: number;
  completed: boolean;
  managerScore?: number | null;
  teamScore?: number | null;
  environmentScore?: number | null;
  // stored AI comment analysis (lib/ai) — words can contradict scores
  aiAnalysis?: unknown;
};

export type RiskHire = {
  highStake?: boolean;
  tasks: RiskTask[];
  checkIns: RiskCheckIn[];
};

import { daysUntil } from "@/lib/format";

export function isOverdue(due: Date | string, now: Date = new Date()): boolean {
  return daysUntil(due, now) < -OVERDUE_GRACE_DAYS;
}

export function overdueTasks(hire: RiskHire, now: Date = new Date()): RiskTask[] {
  return hire.tasks.filter((t) => !t.completed && isOverdue(t.dueDate, now));
}

// What the risk engine counts as overdue. For high-stake hires, only
// role-critical tasks matter — an overdue compliance module is pending,
// not a flight-risk signal. For everyone else, every overdue task counts.
export function riskOverdueTasks(hire: RiskHire, now: Date = new Date()): RiskTask[] {
  const overdue = overdueTasks(hire, now);
  return hire.highStake === true ? overdue.filter((t) => t.critical) : overdue;
}

export function lowScores(
  hire: RiskHire,
  threshold: number = LOW_SCORE_THRESHOLD
): { dayNumber: number; question: string; score: number }[] {
  const completed = hire.checkIns
    .filter((ci) => ci.completed)
    .sort((a, b) => a.dayNumber - b.dayNumber);
  if (completed.length === 0) return [];
  // Only the newest completed check-in drives the flag — improvement
  // should be rewarded immediately.
  const latest = completed[completed.length - 1];
  const found: { dayNumber: number; question: string; score: number }[] = [];
  if (latest.managerScore != null && latest.managerScore <= threshold)
    found.push({ dayNumber: latest.dayNumber, question: "Manager", score: latest.managerScore });
  if (latest.teamScore != null && latest.teamScore <= threshold)
    found.push({ dayNumber: latest.dayNumber, question: "Teammates", score: latest.teamScore });
  if (latest.environmentScore != null && latest.environmentScore <= threshold)
    found.push({ dayNumber: latest.dayNumber, question: "Environment", score: latest.environmentScore });
  return found;
}

// True when the newest completed check-in's words read clearly worse
// than its numeric scores — the classic "fine, I guess" signal.
export function commentContradictsScores(hire: RiskHire): { dayNumber: number } | null {
  const completed = hire.checkIns
    .filter((ci) => ci.completed)
    .sort((a, b) => a.dayNumber - b.dayNumber);
  if (completed.length === 0) return null;
  const latest = completed[completed.length - 1];
  const raw = latest.aiAnalysis;
  if (!raw || typeof raw !== "object") return null;
  const a = raw as { label?: string; contradictory?: boolean };
  const negativeWords = a.label === "negative" || a.label === "warning";
  const okScores = [latest.managerScore, latest.teamScore, latest.environmentScore].every(
    (s) => s == null || s >= 3
  );
  if ((negativeWords || a.contradictory) && okScores) return { dayNumber: latest.dayNumber };
  return null;
}

export type RiskAssessment = {
  atRisk: boolean;
  reasons: string[];
};

export function assessRisk(hire: RiskHire, now: Date = new Date()): RiskAssessment {
  const reasons: string[] = [];
  const highStake = hire.highStake === true;

  for (const low of lowScores(
    hire,
    highStake ? HIGH_STAKE_SCORE_THRESHOLD : LOW_SCORE_THRESHOLD
  )) {
    reasons.push(
      `Day ${low.dayNumber} check-in: "${low.question}" scored ${low.score}/5`
    );
  }

  const overdue = riskOverdueTasks(hire, now);
  const overdueThreshold = highStake
    ? HIGH_STAKE_OVERDUE_THRESHOLD
    : OVERDUE_TASK_THRESHOLD;
  if (overdue.length >= overdueThreshold) {
    reasons.push(
      `${overdue.length} overdue ${highStake ? "critical " : ""}task${
        overdue.length === 1 ? "" : "s"
      } (e.g. "${overdue[0].title}")`
    );
  }

  const contradiction = commentContradictsScores(hire);
  if (contradiction) {
    reasons.push(
      `Words in the day-${contradiction.dayNumber} check-in read negative despite OK scores — worth a direct conversation`
    );
  }

  if (highStake && reasons.length > 0) {
    reasons.unshift("High-stake role — retention priority");
  }

  return { atRisk: reasons.length > 0, reasons };
}

// Average of a single completed check-in across the three questions.
export function checkInAverage(ci: RiskCheckIn): number | null {
  const scores = [ci.managerScore, ci.teamScore, ci.environmentScore];
  if (scores.some((s) => s == null)) return null;
  const total = scores.reduce<number>((acc, s) => acc + (s as number), 0);
  return total / scores.length;
}
