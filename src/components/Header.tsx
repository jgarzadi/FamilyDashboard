import type { ActiveParent, HouseholdSettings } from "../../shared/types";
import type { ThemeMode } from "../hooks/useTheme";
import { useLanguage } from "../i18n";
import { formatHeaderDate } from "../utils/dates";
import { LanguageToggle } from "./LanguageToggle";

interface HeaderProps {
  settings: HouseholdSettings;
  todayStr: string;
  theme: ThemeMode;
  parentUnlocked: boolean;
  activeParent: ActiveParent | null;
  onToggleTheme: () => void;
  onToggleParentMode: () => void;
  onOpenAdmin: () => void;
  onOpenTaskModal: () => void;
  onOpenEventModal: () => void;
}

export function Header({
  settings,
  todayStr,
  theme,
  parentUnlocked,
  activeParent,
  onToggleTheme,
  onToggleParentMode,
  onOpenAdmin,
  onOpenTaskModal,
  onOpenEventModal,
}: HeaderProps) {
  const { lang, t } = useLanguage();
  const themeLabel = theme === "dark" ? t.common.switchToLight : t.common.switchToDark;

  return (
    <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
      <div className="flex items-center gap-gutter-md">
        <div className="w-11 h-11 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
            home_work
          </span>
        </div>
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface leading-tight">
            {settings.householdName}
          </h1>
          <p className="font-mono text-mono-md text-on-surface-variant tabular-nums">
            {formatHeaderDate(todayStr, lang)}
            {settings.boardSubtitle ? ` · ${settings.boardSubtitle}` : ""}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-sm">
        {/* Language Toggle (ES / EN) */}
        <LanguageToggle />

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface transition-colors duration-100 ease-out hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            {theme === "dark" ? "light_mode" : "dark_mode"}
          </span>
        </button>

        {/* Parent Mode Status / Lock Toggle */}
        <button
          type="button"
          onClick={onToggleParentMode}
          className={
            parentUnlocked
              ? "inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-secondary-container border border-secondary text-on-secondary-container font-label text-label-lg transition-colors duration-100 ease-out hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
              : "inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-lg transition-colors duration-100 ease-out hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
          }
        >
          <span
            className={`material-symbols-outlined text-[18px] ${parentUnlocked ? "text-on-secondary-container" : "text-primary"}`}
            aria-hidden="true"
          >
            {parentUnlocked ? "lock_open" : "lock"}
          </span>
          <span>
            {parentUnlocked && activeParent
              ? t.header.parentUnlockedAs(activeParent.name)
              : t.header.parentLocked}
          </span>
        </button>

        {/* Admin Page Button */}
        <button
          type="button"
          onClick={onOpenAdmin}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg transition-colors duration-100 ease-out hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            admin_panel_settings
          </span>
          <span>{t.header.admin}</span>
        </button>

        {/* Assign Task Button */}
        <button
          type="button"
          onClick={onOpenTaskModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-100 ease-out hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add_task
          </span>
          <span>{t.header.assignTask}</span>
        </button>

        {/* Add Event Button */}
        <button
          type="button"
          onClick={onOpenEventModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg transition-colors duration-100 ease-out hover:bg-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
            event
          </span>
          <span>{t.header.addEvent}</span>
        </button>
      </div>
    </header>
  );
}
