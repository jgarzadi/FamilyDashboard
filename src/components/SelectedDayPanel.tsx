import type { CalendarEvent, Member, Task } from "../../shared/types";
import { useLanguage } from "../i18n";
import { formatSelectedDayTitle } from "../utils/dates";
import { getMemberColorStyle } from "../utils/memberColors";
import {
  formatRecurrenceLabel,
  getDueBadge,
  getTasksForDate,
  type DueBadgeInfo,
} from "../utils/recurrence";

interface SelectedDayPanelProps {
  selectedDate: string;
  todayStr: string;
  selectedMember: string;
  memberMap: Map<string, Member>;
  events: CalendarEvent[];
  tasks: Task[];
  parentUnlocked: boolean;
  onToggleTask: (taskId: string, dateStr: string) => void;
  onEditEvent: (event: CalendarEvent) => void;
  onDeleteEvent: (event: CalendarEvent) => void;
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

export function SelectedDayPanel({
  selectedDate,
  todayStr,
  selectedMember,
  memberMap,
  events,
  tasks,
  parentUnlocked,
  onToggleTask,
  onEditEvent,
  onDeleteEvent,
  onEditTask,
  onDeleteTask,
}: SelectedDayPanelProps) {
  const { lang, t } = useLanguage();

  const dayEvents = events.filter(
    (ev) =>
      ev.date === selectedDate &&
      (selectedMember === "all" || ev.memberId === selectedMember || ev.memberId === "family"),
  );

  const dayTasks = getTasksForDate(
    tasks.filter((taskItem) => selectedMember === "all" || taskItem.memberId === selectedMember),
    selectedDate,
  );

  const total = dayEvents.length + dayTasks.length;

  return (
    <section
      aria-label={t.selectedDay.ariaSection}
      className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
    >
      <header className="flex items-start justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant">
        <div>
          <span className="font-label text-label-sm text-primary uppercase tracking-wider">
            {t.selectedDay.eyebrow}
          </span>
          <h2 className="font-headline text-headline-md text-on-surface">
            {formatSelectedDayTitle(selectedDate, lang)}
          </h2>
        </div>
        <span className="font-mono text-mono-md px-2.5 py-1 rounded-full bg-surface-container-low text-on-surface-variant tabular-nums">
          {t.selectedDay.itemCount(total)}
        </span>
      </header>

      <div className="flex flex-col gap-gutter-sm">
        {total === 0 ? (
          <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant text-center">
            <p className="font-body text-body-md text-on-surface-variant">{t.selectedDay.empty}</p>
          </div>
        ) : (
          <>
            {dayEvents.map((ev) => {
              const member = ev.memberId === "family" ? null : memberMap.get(ev.memberId);
              const colors = getMemberColorStyle(member ? member.colorKey : "family");
              const memberLabel = member ? member.name : t.common.allFamily;
              const displayTime = ev.time === "All Day" ? t.common.allDay : ev.time;
              // With a note the card grows tall: keep the dot and badge level with the title.
              const rowAlign = ev.note ? "items-start" : "items-center";

              return (
                <div
                  key={ev.id}
                  className={`p-3 rounded border border-outline-variant bg-surface flex ${rowAlign} justify-between gap-3`}
                >
                  <div className={`flex ${rowAlign} gap-2.5 min-w-0`}>
                    <span
                      className={`w-3 h-3 rounded-full shrink-0${ev.note ? " mt-[5px]" : ""}`}
                      style={colors.dotStyle}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface truncate">
                        {ev.title}
                      </p>
                      <p className="font-mono text-mono-md text-on-surface-variant tabular-nums truncate">
                        {displayTime}
                      </p>
                      {ev.note && (
                        <p className="font-body text-body-md text-on-surface-variant whitespace-pre-line break-words">
                          {ev.note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className="px-2.5 py-0.5 rounded-full font-label text-label-sm"
                      style={colors.badgeStyle}
                    >
                      {memberLabel}
                    </span>

                    {parentUnlocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditEvent(ev)}
                          aria-label={`${t.common.edit} ${ev.title}`}
                          title={t.selectedDay.editEvent}
                          className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEvent(ev)}
                          aria-label={`${t.common.delete} ${ev.title}`}
                          title={t.selectedDay.deleteEvent}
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
            })}

            {dayTasks.map((occ) => {
              const member = memberMap.get(occ.task.memberId);
              const colors = getMemberColorStyle(member ? member.colorKey : "slate");
              const badge = getDueBadge(occ, todayStr, t, lang);
              const recurrenceLabel = formatRecurrenceLabel(occ.task, t, lang);
              const rowAlign = occ.task.note ? "items-start" : "items-center";

              return (
                <div
                  key={`${occ.task.id}-${occ.occurrenceDate}`}
                  className={`p-3 rounded border border-outline-variant bg-surface flex ${rowAlign} justify-between gap-3`}
                >
                  <label className={`flex ${rowAlign} gap-2.5 min-w-0 flex-1 cursor-pointer`}>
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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={colors.dotStyle}
                          aria-hidden="true"
                        />
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {t.selectedDay.chorePrefix} · {member ? member.name : t.common.unassigned}
                        </span>
                        {recurrenceLabel && (
                          <span className="inline-flex items-center gap-0.5 font-label text-label-sm text-on-surface-variant">
                            <span>·</span>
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
            })}
          </>
        )}
      </div>
    </section>
  );
}
