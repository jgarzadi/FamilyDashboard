import type { Task } from "../../shared/types";
import type { Language, Translations } from "../i18n";
import {
  addDays,
  formatDateStr,
  formatShortMonthDay,
  getShortWeekdays,
  parseDateStr,
} from "./dates";

export interface TaskOccurrence {
  task: Task;
  occurrenceDate: string;
  completed: boolean;
}

export interface DueBadgeInfo {
  label: string;
  tone: "completed" | "overdue" | "today" | "tomorrow" | "upcoming";
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Date a monthly chore lands on in a given month: the same day number as the start date,
 * moved up to the last day of the month when that day does not exist (the 31st in February).
 */
function monthlyOccurrenceDate(task: Task, year: number, monthIndex: number): string {
  const day = Math.min(parseDateStr(task.dueDate).getDate(), daysInMonth(year, monthIndex));
  return formatDateStr(new Date(year, monthIndex, day));
}

/** Checks the repeat pattern only, ignoring the start date and the end setting. */
function matchesRepeatPattern(task: Task, dateStr: string): boolean {
  const dayOfWeek = parseDateStr(dateStr).getDay();
  if (task.recurrenceType === "daily") {
    return true;
  }
  if (task.recurrenceType === "weekdays") {
    return dayOfWeek >= 1 && dayOfWeek <= 5;
  }
  if (task.recurrenceType === "weekly") {
    const days = task.recurrenceDays.length > 0 ? task.recurrenceDays : [parseDateStr(task.dueDate).getDay()];
    return days.includes(dayOfWeek);
  }
  if (task.recurrenceType === "monthly") {
    const d = parseDateStr(dateStr);
    return monthlyOccurrenceDate(task, d.getFullYear(), d.getMonth()) === dateStr;
  }
  return false;
}

/**
 * First date on or after `fromStr` (and never before the start date) that fits the repeat
 * pattern. Every pattern lands at least once a month, so this always finds a date.
 */
function nextPatternDate(task: Task, fromStr: string): string {
  const start = task.dueDate > fromStr ? task.dueDate : fromStr;
  if (task.recurrenceType === "monthly") {
    let month = parseDateStr(start);
    for (let i = 0; i < 2; i++) {
      const candidate = monthlyOccurrenceDate(task, month.getFullYear(), month.getMonth());
      if (candidate >= start) {
        return candidate;
      }
      month = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    }
  }
  for (let offset = 0; offset < 7; offset++) {
    const candidate = addDays(start, offset);
    if (matchesRepeatPattern(task, candidate)) {
      return candidate;
    }
  }
  return start;
}

const taskEndDateCache = new WeakMap<Task, string | null>();

/**
 * Last date a task can occur on: the chosen end date, or the Nth occurrence for "ends after
 * N times". Null when the task never ends. Memoized per task snapshot.
 */
export function getTaskEndDate(task: Task): string | null {
  const cached = taskEndDateCache.get(task);
  if (cached !== undefined) return cached;

  let endDate: string | null = null;
  if (task.recurrenceEndDate) {
    endDate = task.recurrenceEndDate;
  } else if (task.recurrenceEndAfter !== null && task.recurrenceEndAfter > 0) {
    endDate = nextPatternDate(task, task.dueDate);
    for (let remaining = task.recurrenceEndAfter - 1; remaining > 0; remaining--) {
      endDate = nextPatternDate(task, addDays(endDate, 1));
    }
  }

  taskEndDateCache.set(task, endDate);
  return endDate;
}

export function doesTaskOccurOnDate(task: Task, dateStr: string): boolean {
  if (task.recurrenceType === "none") {
    return task.dueDate === dateStr;
  }
  if (dateStr < task.dueDate) {
    return false;
  }
  const endDate = getTaskEndDate(task);
  if (endDate !== null && dateStr > endDate) {
    return false;
  }
  return matchesRepeatPattern(task, dateStr);
}

/** Next date on or after `fromStr` when the task occurs, or null once the task has ended. */
export function getNextOccurrence(task: Task, fromStr: string): string | null {
  if (task.recurrenceType === "none") {
    return task.dueDate >= fromStr ? task.dueDate : null;
  }
  const next = nextPatternDate(task, fromStr);
  const endDate = getTaskEndDate(task);
  if (endDate !== null && next > endDate) {
    return null;
  }
  return next;
}

export function isTaskCompletedOnDate(task: Task, dateStr: string): boolean {
  if (task.recurrenceType === "none") {
    return task.completed;
  }
  return task.completedDates.includes(dateStr);
}

export function getTasksForDate(tasks: Task[], dateStr: string): TaskOccurrence[] {
  const list: TaskOccurrence[] = [];
  for (const task of tasks) {
    if (doesTaskOccurOnDate(task, dateStr)) {
      list.push({
        task,
        occurrenceDate: dateStr,
        completed: isTaskCompletedOnDate(task, dateStr),
      });
    }
  }
  return list;
}

/**
 * Resolves the single active occurrence to show in the "Chores & Due Tasks" panel
 * relative to today's date so recurring chores stay clean and actionable.
 * Returns null once a repeating chore has ended and has no occurrence left.
 */
export function getActiveChoreOccurrence(task: Task, todayStr: string): TaskOccurrence | null {
  if (task.recurrenceType === "none") {
    return {
      task,
      occurrenceDate: task.dueDate,
      completed: task.completed,
    };
  }

  const next = getNextOccurrence(task, todayStr);
  if (next === null) {
    return null;
  }
  return {
    task,
    occurrenceDate: next,
    completed: task.completedDates.includes(next),
  };
}

export function getDueBadge(
  occurrence: TaskOccurrence,
  todayStr: string,
  t: Translations,
  lang: Language = "es",
): DueBadgeInfo {
  if (occurrence.completed) {
    return { label: t.badges.completed, tone: "completed" };
  }
  if (occurrence.occurrenceDate < todayStr) {
    return { label: t.badges.overdue, tone: "overdue" };
  }
  if (occurrence.occurrenceDate === todayStr) {
    return { label: t.badges.dueToday, tone: "today" };
  }
  if (occurrence.occurrenceDate === addDays(todayStr, 1)) {
    return { label: t.badges.dueTomorrow, tone: "tomorrow" };
  }
  const d = parseDateStr(occurrence.occurrenceDate);
  return {
    label: t.badges.dueOn(formatShortMonthDay(d, lang)),
    tone: "upcoming",
  };
}

export function formatRecurrenceLabel(
  task: Task,
  t: Translations,
  lang: Language = "es",
): string | null {
  if (task.recurrenceType === "none") return null;

  let label: string;
  if (task.recurrenceType === "daily") {
    label = t.recurrence.daily;
  } else if (task.recurrenceType === "weekdays") {
    label = t.recurrence.weekdaysShort;
  } else if (task.recurrenceType === "monthly") {
    label = t.recurrence.monthlyOnDay(parseDateStr(task.dueDate).getDate());
  } else {
    const days = task.recurrenceDays.length > 0 ? task.recurrenceDays : [parseDateStr(task.dueDate).getDay()];
    const shortDays = getShortWeekdays(lang);
    label = `${t.recurrence.weeklyPrefix} · ${days.map((d) => shortDays[d]).join(", ")}`;
  }

  if (task.recurrenceEndDate) {
    const end = parseDateStr(task.recurrenceEndDate);
    // The year only matters when the task ends in a different year than it started.
    const sameYear = end.getFullYear() === parseDateStr(task.dueDate).getFullYear();
    const dateLabel = sameYear
      ? formatShortMonthDay(end, lang)
      : `${formatShortMonthDay(end, lang)} ${end.getFullYear()}`;
    return `${label} · ${t.recurrence.until(dateLabel)}`;
  }
  if (task.recurrenceEndAfter !== null) {
    return `${label} · ${t.recurrence.times(task.recurrenceEndAfter)}`;
  }
  return label;
}
