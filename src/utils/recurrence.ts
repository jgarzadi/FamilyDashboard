import type { Task } from "../../shared/types";
import type { Language, Translations } from "../i18n";
import { addDays, formatShortMonthDay, getShortWeekdays, parseDateStr } from "./dates";

export interface TaskOccurrence {
  task: Task;
  occurrenceDate: string;
  completed: boolean;
}

export interface DueBadgeInfo {
  label: string;
  tone: "completed" | "overdue" | "today" | "tomorrow" | "upcoming";
}

export function doesTaskOccurOnDate(task: Task, dateStr: string): boolean {
  if (task.recurrenceType === "none") {
    return task.dueDate === dateStr;
  }
  if (dateStr < task.dueDate) {
    return false;
  }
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
  return false;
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
 */
export function getActiveChoreOccurrence(task: Task, todayStr: string): TaskOccurrence | null {
  if (task.recurrenceType === "none") {
    return {
      task,
      occurrenceDate: task.dueDate,
      completed: task.completed,
    };
  }

  if (doesTaskOccurOnDate(task, todayStr)) {
    return {
      task,
      occurrenceDate: todayStr,
      completed: task.completedDates.includes(todayStr),
    };
  }

  const searchStart = task.dueDate > todayStr ? task.dueDate : addDays(todayStr, 1);
  for (let offset = 0; offset < 14; offset++) {
    const candidate = addDays(searchStart, offset);
    if (doesTaskOccurOnDate(task, candidate)) {
      return {
        task,
        occurrenceDate: candidate,
        completed: task.completedDates.includes(candidate),
      };
    }
  }

  return null;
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
  if (task.recurrenceType === "daily") return t.recurrence.daily;
  if (task.recurrenceType === "weekdays") return t.recurrence.weekdaysShort;
  if (task.recurrenceType === "weekly") {
    const days = task.recurrenceDays.length > 0 ? task.recurrenceDays : [parseDateStr(task.dueDate).getDay()];
    const shortDays = getShortWeekdays(lang);
    return `${t.recurrence.weeklyPrefix} · ${days.map((d) => shortDays[d]).join(", ")}`;
  }
  return null;
}
