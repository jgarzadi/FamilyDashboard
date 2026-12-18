import { useEffect, useState, type FormEvent } from "react";
import {
  MAX_NOTE_LENGTH,
  clampNote,
  normalizeNote,
  type CalendarEvent,
  type Member,
} from "../../../shared/types";
import { useLanguage } from "../../i18n";
import { ModalShell } from "./ModalShell";

interface EventModalProps {
  open: boolean;
  editingEvent: CalendarEvent | null;
  members: Member[];
  defaultDate: string;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    date: string;
    time: string;
    memberId: string;
    note: string;
  }) => Promise<void>;
  onDelete?: (event: CalendarEvent) => Promise<void>;
}

export function EventModal({
  open,
  editingEvent,
  members,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: EventModalProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState("10:00 AM");
  const [memberId, setMemberId] = useState("family");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setDate(editingEvent.date);
      setTime(editingEvent.time);
      setMemberId(editingEvent.memberId);
      setNote(editingEvent.note);
    } else {
      setTitle("");
      setDate(defaultDate);
      setTime("10:00 AM");
      setMemberId("family");
      setNote("");
    }
    setError(null);
    setSubmitting(false);
  }, [open, editingEvent, defaultDate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        title: title.trim(),
        date,
        time: time.trim() || "All Day",
        memberId,
        note: normalizeNote(note),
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
      title={editingEvent ? t.eventModal.editTitle : t.eventModal.newTitle}
      description={t.eventModal.description}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <div>
          <label
            htmlFor="event-title-input"
            className="block font-label text-label-lg text-on-surface mb-1"
          >
            {t.eventModal.eventTitle}
          </label>
          <input
            id="event-title-input"
            type="text"
            required
            placeholder={t.eventModal.eventPlaceholder}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div>
            <label
              htmlFor="event-date-input"
              className="block font-label text-label-lg text-on-surface mb-1"
            >
              {t.eventModal.date}
            </label>
            <input
              id="event-date-input"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <div>
            <label
              htmlFor="event-time-input"
              className="block font-label text-label-lg text-on-surface mb-1"
            >
              {t.eventModal.time}
            </label>
            <input
              id="event-time-input"
              type="text"
              placeholder={t.eventModal.timePlaceholder}
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-mono-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div>
            <label
              htmlFor="event-member-select"
              className="block font-label text-label-lg text-on-surface mb-1"
            >
              {t.eventModal.who}
            </label>
            <select
              id="event-member-select"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
              className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            >
              <option value="family">{t.common.allFamily}</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="event-note-input"
            className="block font-label text-label-lg text-on-surface mb-1"
          >
            {t.eventModal.locationNote}
          </label>
          <textarea
            id="event-note-input"
            rows={4}
            maxLength={MAX_NOTE_LENGTH}
            placeholder={t.eventModal.locationPlaceholder}
            value={note}
            onChange={(e) => setNote(clampNote(e.target.value))}
            className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md resize-y focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>

        {error && <p className="font-label text-label-sm text-error">{error}</p>}

        <footer className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant">
          <div>
            {editingEvent && onDelete && (
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onDelete(editingEvent);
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
                ? t.eventModal.saving
                : editingEvent
                  ? t.eventModal.saveChanges
                  : t.eventModal.addBtn}
            </button>
          </div>
        </footer>
      </form>
    </ModalShell>
  );
}
