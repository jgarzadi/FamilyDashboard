import type { CalendarEvent, Member, Task } from "../../shared/types";
import { useLanguage } from "../i18n";
import {
  formatDateStr,
  formatWeekRangeHeading,
  getMonthGridDates,
  getMonthName,
  getShortWeekdays,
  getWeekGridDates,
} from "../utils/dates";
import { getMemberColorStyle } from "../utils/memberColors";
import { getTasksForDate } from "../utils/recurrence";
import { MemberFilterBar } from "./MemberFilterBar";

export type CalendarViewMode = "month" | "week";

interface CalendarPanelProps {
  members: Member[];
  memberMap: Map<string, Member>;
  events: CalendarEvent[];
  tasks: Task[];
  selectedMember: string;
  selectedDate: string;
  todayStr: string;
  calendarView: CalendarViewMode;
  currentYear: number;
  currentMonth: number;
  weekAnchor: string;
  onSelectMember: (memberId: string) => void;
  onSelectDate: (dateStr: string) => void;
  onChangeView: (view: CalendarViewMode) => void;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  onGoToday: () => void;
}

export function CalendarPanel({
  members,
  memberMap,
  events,
  tasks,
  selectedMember,
  selectedDate,
  todayStr,
  calendarView,
  currentYear,
  currentMonth,
  weekAnchor,
  onSelectMember,
  onSelectDate,
  onChangeView,
  onPrevPeriod,
  onNextPeriod,
  onGoToday,
}: CalendarPanelProps) {
  const { lang, t } = useLanguage();

  const getColorForMemberId = (memberId: string) => {
    if (memberId === "family") return getMemberColorStyle("family");
    const m = memberMap.get(memberId);
    return getMemberColorStyle(m ? m.colorKey : "family");
  };

  const getFilteredItems = (dateStr: string) => {
    const dayEvents = events.filter(
      (ev) =>
        ev.date === dateStr &&
        (selectedMember === "all" || ev.memberId === selectedMember || ev.memberId === "family"),
    );
    const dayTasks = getTasksForDate(
      tasks.filter((tItem) => selectedMember === "all" || tItem.memberId === selectedMember),
      dateStr,
    );
    return { dayEvents, dayTasks };
  };

  const monthDates = calendarView === "month" ? getMonthGridDates(currentYear, currentMonth) : [];
  const weekDates = calendarView === "week" ? getWeekGridDates(weekAnchor) : [];

  const headingText =
    calendarView === "month"
      ? `${getMonthName(currentMonth, lang)} ${currentYear}`
      : formatWeekRangeHeading(weekDates, lang);

  return (
    <section
      aria-label={t.calendar.ariaSection}
      className="lg:col-span-7 bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
    >
      <MemberFilterBar
        members={members}
        selectedMember={selectedMember}
        onSelectMember={onSelectMember}
      />

      {/* Calendar Month/Week Controls */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-on-surface">{headingText}</h2>
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={onPrevPeriod}
              aria-label={t.calendar.prevPeriod}
              className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors duration-100 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chevron_left
              </span>
            </button>
            <button
              type="button"
              onClick={onGoToday}
              className="px-3 h-8 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm hover:bg-surface-container-low transition-colors duration-100 cursor-pointer"
            >
              {t.calendar.today}
            </button>
            <button
              type="button"
              onClick={onNextPeriod}
              aria-label={t.calendar.nextPeriod}
              className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors duration-100 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                chevron_right
              </span>
            </button>
          </div>
        </div>

        {/* Month / Week View Toggle */}
        <div
          className="inline-flex rounded bg-surface-container-low p-1 border border-outline-variant"
          role="tablist"
          aria-label={t.calendar.viewModeAria}
        >
          <button
            type="button"
            role="tab"
            aria-selected={calendarView === "month"}
            onClick={() => onChangeView("month")}
            className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors duration-100 cursor-pointer ${
              calendarView === "month"
                ? "bg-surface-container-lowest text-on-surface border border-outline-variant"
                : "text-on-surface-variant hover:text-on-surface border border-transparent"
            }`}
          >
            {t.calendar.month}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={calendarView === "week"}
            onClick={() => onChangeView("week")}
            className={`px-3 py-1 rounded-sm font-label text-label-sm transition-colors duration-100 cursor-pointer ${
              calendarView === "week"
                ? "bg-surface-container-lowest text-on-surface border border-outline-variant"
                : "text-on-surface-variant hover:text-on-surface border border-transparent"
            }`}
          >
            {t.calendar.week}
          </button>
        </div>
      </div>

      {/* Day-of-week Header */}
      <div className="grid grid-cols-7 gap-gutter-xs text-center">
        {getShortWeekdays(lang).map((day) => (
          <div key={day} className="font-label text-label-sm text-on-surface-variant py-1">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      {calendarView === "month" ? (
        <div className="grid grid-cols-7 gap-gutter-xs">
          {monthDates.map((cellDate) => {
            const dateStr = formatDateStr(cellDate);
            const inMonth = cellDate.getMonth() === currentMonth;
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            const { dayEvents, dayTasks } = getFilteredItems(dateStr);

            const dots: Array<{ key: string; isEvent: boolean; title: string; colorKey: string }> = [
              ...dayEvents.map((ev) => ({
                key: `ev-${ev.id}`,
                isEvent: true,
                title: ev.title,
                colorKey: ev.memberId,
              })),
              ...dayTasks.map((occ) => ({
                key: `tk-${occ.task.id}`,
                isEvent: false,
                title: occ.task.title,
                colorKey: occ.task.memberId,
              })),
            ];
            const visibleDots = dots.slice(0, 5);
            const extraCount = dots.length - visibleDots.length;

            const previewEvent = dayEvents[0];
            const previewTask = !previewEvent ? dayTasks[0] : undefined;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDate(dateStr)}
                className={`min-h-[84px] p-2 rounded border text-left flex flex-col justify-between transition-colors duration-100 ease-out cursor-pointer overflow-hidden ${
                  isSelected
                    ? "bg-surface-container-low border-primary ring-1 ring-primary"
                    : inMonth
                      ? "bg-surface-container-lowest border-outline-variant hover:bg-surface-container-low"
                      : "bg-surface-container-low/70 border-outline-variant/60 hover:bg-surface-container"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={
                      isToday
                        ? "inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary font-mono text-mono-md tabular-nums"
                        : `font-mono text-mono-md tabular-nums ${inMonth ? "text-on-surface" : "text-on-surface-variant"}`
                    }
                  >
                    {cellDate.getDate()}
                  </span>
                </div>

                <div className="flex flex-col gap-1 w-full mt-1 min-w-0">
                  {previewEvent && (
                    <span
                      className="text-label-sm font-label truncate block"
                      style={getColorForMemberId(previewEvent.memberId).textStyle}
                    >
                      {previewEvent.title}
                    </span>
                  )}
                  {previewTask && (
                    <span
                      className={`text-label-sm font-label truncate block ${previewTask.completed ? "line-through opacity-60" : ""}`}
                      style={getColorForMemberId(previewTask.task.memberId).textStyle}
                    >
                      {previewTask.task.title}
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-1 min-h-[12px]">
                    {visibleDots.map((dot) => (
                      <span
                        key={dot.key}
                        title={dot.title}
                        className={`w-2.5 h-2.5 ${dot.isEvent ? "rounded-full" : "rounded-[3px]"}`}
                        style={getColorForMemberId(dot.colorKey).dotStyle}
                      />
                    ))}
                    {extraCount > 0 && (
                      <span className="font-mono text-label-sm text-on-surface-variant">
                        +{extraCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-gutter-xs">
          {weekDates.map((cellDate) => {
            const dateStr = formatDateStr(cellDate);
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            const { dayEvents, dayTasks } = getFilteredItems(dateStr);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => onSelectDate(dateStr)}
                className={`min-h-[260px] p-2 rounded border text-left flex flex-col gap-2 transition-colors duration-100 ease-out cursor-pointer overflow-hidden ${
                  isSelected
                    ? "bg-surface-container-low border-primary ring-1 ring-primary"
                    : "bg-surface-container-lowest border-outline-variant hover:bg-surface-container-low"
                }`}
              >
                <div className="flex items-center justify-between w-full pb-1 border-b border-outline-variant">
                  <span
                    className={
                      isToday
                        ? "inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-on-primary font-mono text-mono-md tabular-nums"
                        : "font-mono text-mono-md text-on-surface tabular-nums"
                    }
                  >
                    {cellDate.getDate()}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5 w-full min-w-0">
                  {dayEvents.map((ev) => {
                    const colors = getColorForMemberId(ev.memberId);
                    return (
                      <div
                        key={ev.id}
                        className="px-1.5 py-1 rounded-sm text-label-sm font-label leading-tight truncate"
                        style={colors.badgeStyle}
                        title={`${ev.title} (${ev.time})`}
                      >
                        {ev.title}
                      </div>
                    );
                  })}

                  {dayTasks.map((occ) => {
                    const colors = getColorForMemberId(occ.task.memberId);
                    return (
                      <div
                        key={occ.task.id}
                        className={`px-1.5 py-1 rounded-sm border border-outline-variant bg-surface text-on-surface text-label-sm font-body leading-tight flex items-center gap-1 min-w-0 ${
                          occ.completed ? "line-through opacity-60" : ""
                        }`}
                        title={occ.task.title}
                      >
                        <span
                          className="w-2 h-2 rounded-[2px] shrink-0"
                          style={colors.dotStyle}
                        />
                        <span className="truncate">{occ.task.title}</span>
                      </div>
                    );
                  })}

                  {dayEvents.length === 0 && dayTasks.length === 0 && (
                    <span className="text-label-sm text-on-surface-variant">{t.calendar.clear}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Color Legend */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
        <div className="flex flex-wrap items-center gap-gutter-md">
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
            <span className="w-2.5 h-2.5 rounded-full bg-secondary" aria-hidden="true" />
            <span>{t.calendar.familyEvent}</span>
          </span>
          {members.map((member) => (
            <span
              key={member.id}
              className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant"
            >
              <span
                className="w-2.5 h-2.5 rounded-[3px]"
                style={getMemberColorStyle(member.colorKey).dotStyle}
                aria-hidden="true"
              />
              <span>{member.name}</span>
            </span>
          ))}
        </div>
        <span className="font-label text-label-sm text-on-surface-variant">
          {t.calendar.tapToInspect}
        </span>
      </div>
    </section>
  );
}
