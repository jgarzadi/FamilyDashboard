import { useEffect, type ReactNode } from "react";
import { useLanguage } from "../../i18n";

interface ModalShellProps {
  open: boolean;
  title: string;
  description?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalShell({
  open,
  title,
  description,
  maxWidthClass = "max-w-md",
  onClose,
  children,
}: ModalShellProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-lg bg-surface-container-lowest border border-outline-variant p-6 text-on-surface shadow-xl animate-surface-enter`}
      >
        <header className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
            {description && (
              <p className="font-body text-body-md text-on-surface-variant mt-0.5">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.closeDialog}
            className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {children}
      </div>
    </div>
  );
}
