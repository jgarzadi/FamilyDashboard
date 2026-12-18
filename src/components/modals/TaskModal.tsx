import { useEffect, useState, type FormEvent } from "react";
import {
  MAX_NOTE_LENGTH,
  MAX_RECURRENCE_OCCURRENCES,
  clampNote,
  normalizeNote,
  type Member,
  type RecurrenceType,
  type Task,
} from "../../../shared/types";
import { useLanguage } from "../../i18n";
import { getShortWeekdays, parseDateStr } from "../../utils/dates";
import { ModalShell } from "./ModalShell";

type EndMode = "never" | "date" | "count";

interface TaskModalProps {
  open: boolean;
  editingTask: Task | null;
  members: Member[];
  defaultDate: string;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    note: string;
    memberId: string;
    dueDate: string;
    recurrenceType: RecurrenceType;
    recurrenceDays: number[];
    recurrenceEndDate: string | null;
    recurrenceEndAfter: number | null;
  }) => Promise<void>;
  onDelete?: (task: Task) => Promise<void>;
}

export function TaskModal({
  open,
  editingTask,
  members,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const { lang, t, roleLabel } = useLanguage();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [memberId, setMemberId] = useState("");
  const [dueDate, setDueDate] = useState(defaultDate);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>("none");
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([]);
  const [endMode, setEndMode] = useState<EndMode>("never");
  const [endDate, setEndDate] = useState("");
  const [endCount, setEndCount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const recurrenceOptions: Array<{ value: RecurrenceType; label: string }> = [
    { value: "none", label: t.recurrence.none },
    { value: "daily", label: t.recurrence.daily },
    { value: "weekdays", label: t.recurrence.weekdays },
    { value: "weekly", label: t.recurrence.weeklyPick },
    { value: "monthly", label: t.recurrence.monthly },
  ];

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setNote(editingTask.note);
      setMemberId(editingTask.memberId);
      setDueDate(editingTask.dueDate);
      setRecurrenceType(editingTask.recurrenceType);
      setRecurrenceDays(
        editingTask.recurrenceDays.length > 0
          ? editingTask.recurrenceDays
          : [parseDateStr(editingTask.dueDate).getDay()],
      );
      setEndMode(editingTask.recurrenceEndDate ? "date" : editingTask.recurrenceEndAfter !== null ? "count" : "never");
      setEndDate(editingTask.recurrenceEndDate ?? "");
      setEndCount(editingTask.recurrenceEndAfter !== null ? String(editingTask.recurrenceEndAfter) : "");
    } else {
      const firstKid = members.find((m) => m.role === "Kid") ?? members[0];
      setTitle("");
      setNote("");
      setMemberId(firstKid?.id ?? "");
      setDueDate(defaultDate);
      setRecurrenceType("none");
      setRecurrenceDays([parseDateStr(defaultDate).getDay()]);
      setEndMode("never");
      setEndDate("");
      setEndCount("");
    }
    setError(null);
    setSubmitting(false);
  }, [open, editingTask, members, defaultDate]);

  const toggleWeekday = (dayIndex: number) => {
    setRecurrenceDays((prev) => {
      if (prev.includes(dayIndex)) {
        return prev.length > 1 ? prev.filter((d) => d !== dayIndex) : prev;
      }
      return [...prev, dayIndex].sort((a, b) => a - b);
    });
  };

  // Returns an error message when the "Ends" setting is missing or invalid, else null.
  const validateEnd = (): string | null => {
    if (recurrenceType === "none" || endMode === "never") return null;
    if (endMode === "date") {
      return endDate && endDate >= dueDate ? null : t.taskModal.errEndDate;
    }
    const count = Number(endCount);
    return Number.isInteger(count) && count >= 1 && count <= MAX_RECURRENCE_OCCURRENCES
      ? null
      : t.taskModal.errEndCount;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !memberId || !dueDate) return;
    const endError = validateEnd();
    if (endError) {
      setError(endError);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const isRecurring = recurrenceType !== "none";
      await onSave({
        title: title.trim(),
        note: normalizeNote(note),
        memberId,
        dueDate,
        recurrenceType,
        recurrenceDays: recurrenceType === "weekly" ? recurrenceDays : [],
        recurrenceEndDate: isRecurring && endMode === "date" ? endDate : null,
        recurrenceEndAfter: isRecurring && endMode === "count" ? Number(endCount) : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      title={editingTask ? t.taskModal.editTitle : t.taskModal.newTitle}
      description={t.taskModal.description}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div>
          <label
            htmlFor="task-title-input"
            className="block font-label text-label-lg text-on-surface mb-1"
          >
            {t.taskModal.taskName}
          </label>
          <input
            id="task-title-input"
            type="text"
            required
            placeholder={t.taskModal.taskPlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div>
            <label
              htmlFor="task-member-select"
              className="block font-label text-label-lg text-on-surface mb-1"
            >
              {t.taskModal.assignTo}
            </label>
            <select
              id="task-member-select"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({roleLabel(m.role)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-date-input"
              className="block font-label text-label-lg text-on-surface mb-1"
            >
              {recurrenceType === "none" ? t.taskModal.dueDate : t.taskModal.startDate}
            </label>
            <input
              id="task-date-input"
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="task-recurrence-select"
            className="block font-label text-label-lg text-on-surface mb-1"
          >
            {t.taskModal.repeat}
          </label>
          <select
            id="task-recurrence-select"
            value={recurrenceType}
            onChange={(e) => {
              const next = e.target.value as RecurrenceType;
              setRecurrenceType(next);
              if (next === "weekly" && recurrenceDays.length === 0) {
                setRecurrenceDays([parseDateStr(dueDate).getDay()]);
              }
            }}
            className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            {recurrenceOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {recurrenceType === "weekly" && (
          <div>
            <span className="block font-label text-label-sm text-on-surface-variant mb-1.5">
              {t.taskModal.repeatOnDays}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {getShortWeekdays(lang).map((dayLabel, idx) => {
                const active = recurrenceDays.includes(idx);
                return (
                  <button
                    key={dayLabel}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleWeekday(idx)}
                    className={`px-2.5 py-1.5 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
                      active
                        ? "bg-primary text-on-primary border-primary"
                        : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low"
                    }`}
                  >
                    {dayLabel}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {recurrenceType === "monthly" && dueDate && (
          <p className="font-label text-label-sm text-on-surface-variant">
            {t.taskModal.monthlyHint(parseDateStr(dueDate).getDate())}
          </p>
        )}

        {recurrenceType !== "none" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div>
              <label
                htmlFor="task-end-select"
                className="block font-label text-label-lg text-on-surface mb-1"
              >
                {t.taskModal.ends}
              </label>
              <select
                id="task-end-select"
                value={endMode}
                onChange={(e) => {
                  setEndMode(e.target.value as EndMode);
                  setError(null);
                }}
                className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              >
                <option value="never">{t.taskModal.endsNever}</option>
                <option value="date">{t.taskModal.endsOnDate}</option>
                <option value="count">{t.taskModal.endsAfterCount}</option>
              </select>
            </div>

            {endMode === "date" && (
              <div>
                <label
                  htmlFor="task-end-date"
                  className="block font-label text-label-lg text-on-surface mb-1"
                >
                  {t.taskModal.endDate}
                </label>
                <input
                  id="task-end-date"
                  type="date"
                  required
                  min={dueDate}
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setError(null);
                  }}
                  className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            {endMode === "count" && (
              <div>
                <label
                  htmlFor="task-end-count"
                  className="block font-label text-label-lg text-on-surface mb-1"
                >
                  {t.taskModal.endCount}
                </label>
                <input
                  id="task-end-count"
                  type="number"
                  required
                  min={1}
                  max={MAX_RECURRENCE_OCCURRENCES}
                  step={1}
                  inputMode="numeric"
                  value={endCount}
                  onChange={(e) => {
                    setEndCount(e.target.value);
                    setError(null);
                  }}
                  className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="task-note-input"
            className="block font-label text-label-lg text-on-surface mb-1"
          >
            {t.taskModal.noteLabel}
          </label>
          <textarea
            id="task-note-input"
            rows={4}
            maxLength={MAX_NOTE_LENGTH}
            placeholder={t.taskModal.notePlaceholder}
            value={note}
            onChange={(e) => setNote(clampNote(e.target.value))}
            className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md resize-y focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        {error && <p className="font-label text-label-sm text-error">{error}</p>}

        <footer className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
          <div>
            {editingTask && onDelete && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onDelete(editingTask);
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Error");
                    setSubmitting(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-error/40 bg-error-container/50 text-on-error-container font-label text-label-sm hover:bg-error-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete
                </span>
                <span>{t.common.delete}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? t.taskModal.saving
                : editingTask
                  ? t.taskModal.saveChanges
                  : t.taskModal.assignBtn}
            </button>
          </div>
        </footer>
      </form>
    </ModalShell>
  );
}
