import { useLanguage } from "../i18n";

export function LanguageToggle() {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      className="inline-flex items-center rounded-full bg-surface-container-low p-0.5 border border-outline-variant"
      role="group"
      aria-label={t.common.switchLanguage}
    >
      <button
        type="button"
        aria-pressed={lang === "es"}
        onClick={() => setLang("es")}
        className={`px-2.5 py-1 rounded-full font-mono text-label-sm transition-colors duration-100 cursor-pointer ${
          lang === "es"
            ? "bg-primary text-on-primary"
            : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        ES
      </button>
      <button
        type="button"
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
        className={`px-2.5 py-1 rounded-full font-mono text-label-sm transition-colors duration-100 cursor-pointer ${
          lang === "en"
            ? "bg-primary text-on-primary"
            : "text-on-surface-variant hover:text-on-surface"
        }`}
      >
        EN
      </button>
    </div>
  );
}
