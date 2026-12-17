import { useEffect, useMemo, useRef, useState } from "react";
import type { CalendarEvent, Member, Task } from "../shared/types";
import { AdminPage } from "./components/AdminPage";
import { CalendarPanel, type CalendarViewMode } from "./components/CalendarPanel";
import { ChoresPanel } from "./components/ChoresPanel";
import { Header } from "./components/Header";
import { EventModal } from "./components/modals/EventModal";
import { PinModal } from "./components/modals/PinModal";
import { TaskModal } from "./components/modals/TaskModal";
import { SelectedDayPanel } from "./components/SelectedDayPanel";
import { WelcomeWizard } from "./components/WelcomeWizard";
import { useBoard } from "./hooks/useBoard";
import { useTheme } from "./hooks/useTheme";
import { useToday } from "./hooks/useToday";
import { useLanguage } from "./i18n";
import { addDays, parseDateStr } from "./utils/dates";

type AppView = "board" | "admin";

type PendingAdminAction =
  | { type: "task"; task?: Task }
  | { type: "event"; event?: CalendarEvent }
  | { type: "admin" }
  | null;

export default function App() {
  const { t } = useLanguage();
  const todayStr = useToday();
  const prevTodayRef = useRef(todayStr);
  const { theme, toggleTheme } = useTheme();
  const {
    board,
    loading,
    error,
    parentUnlocked,
    activeParent,
    refreshBoard,
    completeSetup,
    unlockParentMode,
    lockParentMode,
    toggleTask,
    createTask,
    updateTask,
    deleteTask,
    createEvent,
    updateEvent,
    deleteEvent,
    createMember,
    updateMember,
    deleteMember,
    updateSettings,
  } = useBoard();

  const initialDate = parseDateStr(todayStr);
  const [view, setView] = useState<AppView>("board");
  const [selectedMember, setSelectedMember] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [calendarView, setCalendarView] = useState<CalendarViewMode>("month");
  const [currentYear, setCurrentYear] = useState<number>(initialDate.getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(initialDate.getMonth());
  const [weekAnchor, setWeekAnchor] = useState<string>(todayStr);

  // Modals
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAdminAction>(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);

  // Leave Admin view automatically if Parent Mode locks
  useEffect(() => {
    if (!parentUnlocked && view === "admin") {
      setView("board");
    }
  }, [parentUnlocked, view]);

  // Midnight auto-advance if viewing previous "today"
  useEffect(() => {
    const previousToday = prevTodayRef.current;
    if (previousToday !== todayStr) {
      prevTodayRef.current = todayStr;
      if (selectedDate === previousToday) {
        const next = parseDateStr(todayStr);
        setSelectedDate(todayStr);
        setCurrentYear(next.getFullYear());
        setCurrentMonth(next.getMonth());
        setWeekAnchor(todayStr);
      }
    }
  }, [todayStr, selectedDate]);

  // Keep page title in sync with household name and language
  useEffect(() => {
    if (board?.settings.setupCompleted && board.settings.householdName) {
      document.title = `Hearthboard — ${board.settings.householdName}`;
    } else {
      document.title = t.wizard.pageTitle;
    }
  }, [board?.settings.setupCompleted, board?.settings.householdName, t.wizard.pageTitle]);

  // Reset member filter if that member was deleted
  useEffect(() => {
    if (!board || selectedMember === "all") return;
    if (!board.members.some((m) => m.id === selectedMember)) {
      setSelectedMember("all");
    }
  }, [board, selectedMember]);

  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    if (board) {
      for (const m of board.members) map.set(m.id, m);
    }
    return map;
  }, [board]);

  const parentMembers = useMemo(
    () => (board ? board.members.filter((m) => m.role === "Parent") : []),
    [board],
  );

  const executeAdminAction = (action: Exclude<PendingAdminAction, null>) => {
    if (action.type === "task") {
      setEditingTask(action.task ?? null);
      setTaskModalOpen(true);
    } else if (action.type === "event") {
      setEditingEvent(action.event ?? null);
      setEventModalOpen(true);
    } else if (action.type === "admin") {
      setView("admin");
    }
  };

  const requestAdminAction = (action: Exclude<PendingAdminAction, null>) => {
    if (!parentUnlocked) {
      setPendingAction(action);
      setPinModalOpen(true);
      return;
    }
    executeAdminAction(action);
  };

  const handleToggleParentMode = () => {
    if (parentUnlocked) {
      void lockParentMode();
    } else {
      setPendingAction(null);
      setPinModalOpen(true);
    }
  };

  const handlePinUnlock = async (pin: string, parentId?: string) => {
    await unlockParentMode(pin, parentId);
    setPinModalOpen(false);
    if (pendingAction) {
      const next = pendingAction;
      setPendingAction(null);
      executeAdminAction(next);
    }
  };

  const handleGoToday = () => {
    const d = parseDateStr(todayStr);
    setSelectedDate(todayStr);
    setCurrentYear(d.getFullYear());
    setCurrentMonth(d.getMonth());
    setWeekAnchor(todayStr);
  };

  const handlePrevPeriod = () => {
    if (calendarView === "month") {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear((y) => y - 1);
      } else {
        setCurrentMonth((m) => m - 1);
      }
    } else {
      setWeekAnchor((prev) => addDays(prev, -7));
    }
  };

  const handleNextPeriod = () => {
    if (calendarView === "month") {
      if (currentMonth === 11) {
        setCurrentMonth(0);
        setCurrentYear((y) => y + 1);
      } else {
        setCurrentMonth((m) => m + 1);
      }
    } else {
      setWeekAnchor((prev) => addDays(prev, 7));
    }
  };

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const d = parseDateStr(dateStr);
    if (calendarView === "month" && (d.getMonth() !== currentMonth || d.getFullYear() !== currentYear)) {
      setCurrentYear(d.getFullYear());
      setCurrentMonth(d.getMonth());
    }
  };

  const handleDeleteTask = async (task: Task) => {
    if (!window.confirm(t.taskModal.confirmDelete(task.title))) return;
    await deleteTask(task.id);
  };

  const handleDeleteEvent = async (ev: CalendarEvent) => {
    if (!window.confirm(t.eventModal.confirmDelete(ev.title))) return;
    await deleteEvent(ev.id);
  };

  if (loading && !board) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-md bg-primary text-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
              home_work
            </span>
          </div>
          <p className="font-headline text-headline-md">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  if (error && !board) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface p-6">
        <div className="max-w-md w-full rounded-md bg-surface-container-lowest border border-outline-variant p-6 flex flex-col gap-4 text-center">
          <p className="font-headline text-headline-md text-error">{t.common.unableToReach}</p>
          <p className="font-body text-body-md text-on-surface-variant">{error}</p>
          <button
            type="button"
            onClick={() => void refreshBoard()}
            className="self-center px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container cursor-pointer"
          >
            {t.common.retry}
          </button>
        </div>
      </div>
    );
  }

  if (!board) return null;

  // Show Welcome Wizard when database is empty / household not set up yet
  if (!board.settings.setupCompleted) {
    return (
      <WelcomeWizard
        theme={theme}
        onToggleTheme={toggleTheme}
        onComplete={completeSetup}
      />
    );
  }

  // Dedicated Parent Admin Page
  if (view === "admin" && parentUnlocked) {
    return (
      <AdminPage
        settings={board.settings}
        members={board.members}
        activeParent={activeParent}
        theme={theme}
        onToggleTheme={toggleTheme}
        onBackToBoard={() => setView("board")}
        onLockParentMode={() => {
          setView("board");
          void lockParentMode();
        }}
        onUpdateSettings={updateSettings}
        onCreateMember={createMember}
        onUpdateMember={updateMember}
        onDeleteMember={deleteMember}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col max-w-[1280px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md gap-gutter-md">
      <Header
        settings={board.settings}
        todayStr={todayStr}
        theme={theme}
        parentUnlocked={parentUnlocked}
        activeParent={activeParent}
        onToggleTheme={toggleTheme}
        onToggleParentMode={handleToggleParentMode}
        onOpenAdmin={() => requestAdminAction({ type: "admin" })}
        onOpenTaskModal={() => requestAdminAction({ type: "task" })}
        onOpenEventModal={() => requestAdminAction({ type: "event" })}
      />

      <main className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start flex-1">
        <CalendarPanel
          members={board.members}
          memberMap={memberMap}
          events={board.events}
          tasks={board.tasks}
          selectedMember={selectedMember}
          selectedDate={selectedDate}
          todayStr={todayStr}
          calendarView={calendarView}
          currentYear={currentYear}
          currentMonth={currentMonth}
          weekAnchor={weekAnchor}
          onSelectMember={setSelectedMember}
          onSelectDate={handleSelectDate}
          onChangeView={(viewMode) => {
            setCalendarView(viewMode);
            if (viewMode === "week") setWeekAnchor(selectedDate);
          }}
          onPrevPeriod={handlePrevPeriod}
          onNextPeriod={handleNextPeriod}
          onGoToday={handleGoToday}
        />

        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <SelectedDayPanel
            selectedDate={selectedDate}
            todayStr={todayStr}
            selectedMember={selectedMember}
            memberMap={memberMap}
            events={board.events}
            tasks={board.tasks}
            parentUnlocked={parentUnlocked}
            onToggleTask={(taskId, dateStr) => void toggleTask(taskId, dateStr)}
            onEditEvent={(ev) => requestAdminAction({ type: "event", event: ev })}
            onDeleteEvent={(ev) => void handleDeleteEvent(ev)}
            onEditTask={(task) => requestAdminAction({ type: "task", task })}
            onDeleteTask={(task) => void handleDeleteTask(task)}
          />

          <ChoresPanel
            tasks={board.tasks}
            memberMap={memberMap}
            selectedMember={selectedMember}
            todayStr={todayStr}
            parentUnlocked={parentUnlocked}
            onToggleTask={(taskId, dateStr) => void toggleTask(taskId, dateStr)}
            onEditTask={(task) => requestAdminAction({ type: "task", task })}
            onDeleteTask={(task) => void handleDeleteTask(task)}
          />
        </div>
      </main>

      <PinModal
        open={pinModalOpen}
        parents={parentMembers}
        onClose={() => {
          setPinModalOpen(false);
          setPendingAction(null);
        }}
        onUnlock={handlePinUnlock}
      />

      <TaskModal
        open={taskModalOpen}
        editingTask={editingTask}
        members={board.members}
        defaultDate={selectedDate}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={async (payload) => {
          if (editingTask) {
            await updateTask(editingTask.id, payload);
          } else {
            await createTask(payload);
          }
          setSelectedDate(payload.dueDate);
          const d = parseDateStr(payload.dueDate);
          setCurrentYear(d.getFullYear());
          setCurrentMonth(d.getMonth());
          setWeekAnchor(payload.dueDate);
        }}
        onDelete={async (task) => {
          await deleteTask(task.id);
        }}
      />

      <EventModal
        open={eventModalOpen}
        editingEvent={editingEvent}
        members={board.members}
        defaultDate={selectedDate}
        onClose={() => {
          setEventModalOpen(false);
          setEditingEvent(null);
        }}
        onSave={async (payload) => {
          if (editingEvent) {
            await updateEvent(editingEvent.id, payload);
          } else {
            await createEvent(payload);
          }
          setSelectedDate(payload.date);
          const d = parseDateStr(payload.date);
          setCurrentYear(d.getFullYear());
          setCurrentMonth(d.getMonth());
          setWeekAnchor(payload.date);
        }}
        onDelete={async (ev) => {
          await deleteEvent(ev.id);
        }}
      />
    </div>
  );
}
