import { useState } from "react";
import type { Member, Task } from "../../shared/types";
import { useLanguage } from "../i18n";
import { getMemberColorStyle } from "../utils/memberColors";
import {
  formatRecurrenceLabel,
  getActiveChoreOccurrence,
  getDueBadge,
  type DueBadgeInfo,
  type TaskOccurrence,
} from "../utils/recurrence";

interface ChoresPanelProps {
  tasks: Task[];
  memberMap: Map<string, Member>;
  selectedMember: string;
  todayStr: string;
  parentUnlocked: boolean;
  onToggleTask: (taskId: string, dateStr: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

function getBadgeClasses(tone: DueBadgeInfo["tone"]): string {
  switch (tone) {
    case "completed":
      return "bg-success-bg text-success-text";
    case "overdue":
      return "bg-error-container text-on-error-container";
    case "today":
      return "bg-warning-bg text-warning-text";
    default:
      return "bg-surface-container text-on-surface-variant";
  }
}

export function ChoresPanel({
  tasks,
  memberMap,
  selectedMember,
  todayStr,
  parentUnlocked,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: ChoresPanelProps) {
  const { lang, t } = useLanguage();
  const [showOlderCompleted, setShowOlderCompleted] = useState(false);

  const memberTasks = tasks.filter(
    (taskItem) => selectedMember === "all" || taskItem.memberId === selectedMember,
  );

  const allOccurrences = memberTasks
    .map((taskItem) => getActiveChoreOccurrence(taskItem, todayStr))
    .filter((occ): occ is TaskOccurrence => occ !== null);

  const isOlderCompletedOneTime = (occ: TaskOccurrence) =>
    occ.task.recurrenceType === "none" &&
    occ.completed &&
    occ.task.completedAt !== null &&
    occ.task.completedAt < todayStr;

  const olderCompletedCount = allOccurrences.filter(isOlderCompletedOneTime).length;

  const visibleOccurrences = allOccurrences
    .filter((occ) => showOlderCompleted || !isOlderCompletedOneTime(occ))
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const dateCmp = a.occurrenceDate.localeCompare(b.occurrenceDate);
      if (dateCmp !== 0) return dateCmp;
      return a.task.title.localeCompare(b.task.title);
    });

  const dueCount = visibleOccurrences.filter(
    (occ) => !occ.completed && occ.occurrenceDate <= todayStr,
  ).length;

  return (
    <section
      aria-label={t.chores.ariaSection}
      className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
    >
      <header className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">{t.chores.title}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{t.chores.subtitle}</p>
        </div>
        <span
          className={`font-label text-label-sm px-2.5 py-1 rounded-full tabular-nums ${
            dueCount > 0 ? "bg-warning-bg text-warning-text" : "bg-success-bg text-success-text"
          }`}
        >
          {dueCount > 0 ? t.chores.dueCount(dueCount) : t.chores.allCaughtUp}
        </span>
      </header>

      <div className="flex flex-col gap-gutter-sm">
        {visibleOccurrences.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">{t.chores.empty}</p>
        ) : (
          visibleOccurrences.map((occ) => {
            const member = memberMap.get(occ.task.memberId);
            const colors = getMemberColorStyle(member ? member.colorKey : "slate");
            const badge = getDueBadge(occ, todayStr, t, lang);
            const recurrenceLabel = formatRecurrenceLabel(occ.task, t, lang);
            const rowAlign = occ.task.note ? "items-start" : "items-center";

            return (
              <div
                key={occ.task.id}
                className={`flex ${rowAlign} justify-between gap-3 p-3 rounded border border-outline-variant bg-surface hover:bg-surface-container-low transition-colors duration-100 ease-out`}
              >
                <label className={`flex ${rowAlign} gap-3 min-w-0 flex-1 cursor-pointer`}>
                  <input
                    type="checkbox"
                    checked={occ.completed}
                    onChange={() => onToggleTask(occ.task.id, occ.occurrenceDate)}
                    className={`hb-checkbox${occ.task.note ? " mt-px" : ""}`}
                  />
                  <div className="min-w-0">
                    <p
                      className={`font-body text-body-lg truncate ${
                        occ.completed ? "line-through text-on-surface-variant" : "text-on-surface"
                      }`}
                    >
                      {occ.task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span
                        className="inline-flex items-center gap-1 font-label text-label-sm"
                        style={colors.textStyle}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={colors.dotStyle}
                          aria-hidden="true"
                        />
                        <span>{member ? member.name : t.common.unassigned}</span>
                      </span>

                      {recurrenceLabel && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-surface-container text-on-surface-variant font-label text-[11px] leading-none">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            repeat
                          </span>
                          <span>{recurrenceLabel}</span>
                        </span>
                      )}
                    </div>
                    {occ.task.note && (
                      <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line break-words mt-1">
                        {occ.task.note}
                      </p>
                    )}
                  </div>
                </label>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${getBadgeClasses(badge.tone)}`}
                  >
                    {badge.label}
                  </span>

                  {parentUnlocked && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditTask(occ.task)}
                        aria-label={`${t.common.edit} ${occ.task.title}`}
                        title={t.selectedDay.editTask}
                        className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          edit
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(occ.task)}
                        aria-label={`${t.common.delete} ${occ.task.title}`}
                        title={t.selectedDay.deleteTask}
                        className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}

        {olderCompletedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowOlderCompleted((prev) => !prev)}
            className="self-start mt-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface underline underline-offset-2 cursor-pointer"
          >
            {showOlderCompleted ? t.chores.hideOlder : t.chores.showOlder(olderCompletedCount)}
          </button>
        )}
      </div>
    </section>
  );
}
