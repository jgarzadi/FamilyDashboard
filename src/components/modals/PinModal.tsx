import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Member } from "../../../shared/types";
import { ApiError } from "../../api/client";
import { useLanguage } from "../../i18n";
import { getMemberColorStyle } from "../../utils/memberColors";
import { ModalShell } from "./ModalShell";

interface PinModalProps {
  open: boolean;
  parents: Member[];
  onClose: () => void;
  onUnlock: (pin: string, parentId?: string) => Promise<void>;
}

export function PinModal({ open, parents, onClose, onUnlock }: PinModalProps) {
  const { t } = useLanguage();
  const [selectedParentId, setSelectedParentId] = useState<string | undefined>(undefined);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedParentId(parents.length === 1 ? parents[0].id : undefined);
      setPin("");
      setError(null);
      setSubmitting(false);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, parents]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) return;
    setSubmitting(true);
    setError(null);
    try {
      await onUnlock(cleaned, selectedParentId);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setError(t.pinModal.incorrectPin);
      } else {
        setError(err instanceof Error ? err.message : t.pinModal.incorrectPin);
      }
      setPin("");
      inputRef.current?.focus();
    } finally {
      setSubmitting(false);
    }
  };

  const selectedParentName = parents.find((p) => p.id === selectedParentId)?.name;

  return (
    <ModalShell
      open={open}
      title={t.pinModal.title}
      description={t.pinModal.description}
      maxWidthClass="max-w-sm"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        {parents.length > 1 && (
          <div>
            <span className="block font-label text-label-sm text-on-surface-variant mb-1.5">
              {t.pinModal.selectParent}
            </span>
            <div className="flex flex-wrap gap-2">
              {parents.map((p) => {
                const isSelected = selectedParentId === p.id;
                const colors = getMemberColorStyle(p.colorKey);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedParentId((prev) => (prev === p.id ? undefined : p.id));
                      setError(null);
                      inputRef.current?.focus();
                    }}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border font-label text-label-lg transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-inverse-surface text-inverse-on-surface border-inverse-surface"
                        : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={colors.dotStyle}
                      aria-hidden="true"
                    />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="pin-input"
            className="block font-label text-label-lg text-on-surface mb-1.5"
          >
            {selectedParentName
              ? t.pinModal.enterPinFor(selectedParentName)
              : t.pinModal.enterPin}
          </label>
          <input
            ref={inputRef}
            id="pin-input"
            type="password"
            inputMode="numeric"
            maxLength={4}
            placeholder="••••"
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, "").slice(0, 4));
              setError(null);
            }}
            className="w-full px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-on-surface font-mono text-headline-md tracking-widest text-center focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          {error && <p className="mt-1.5 font-label text-label-sm text-error">{error}</p>}
        </div>

        <footer className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting || pin.length < 4}
            className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 cursor-pointer"
          >
            {submitting ? t.pinModal.checking : t.pinModal.unlock}
          </button>
        </footer>
      </form>
    </ModalShell>
  );
}
