import { useEffect, useState, type FormEvent } from "react";
import {
  MEMBER_COLOR_PRESETS,
  type MemberColorKey,
  type SetupChildInput,
  type SetupPayload,
} from "../../shared/types";
import type { ThemeMode } from "../hooks/useTheme";
import { useLanguage } from "../i18n";
import { getMemberColorStyle } from "../utils/memberColors";
import { LanguageToggle } from "./LanguageToggle";

interface WelcomeWizardProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onComplete: (payload: SetupPayload) => Promise<void>;
}

interface ParentDraft {
  name: string;
  colorKey: MemberColorKey;
  pin: string;
  confirmPin: string;
}

export function WelcomeWizard({ theme, onToggleTheme, onComplete }: WelcomeWizardProps) {
  const { t, roleLabel } = useLanguage();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Household
  const [householdName, setHouseholdName] = useState("");
  const [boardSubtitle, setBoardSubtitle] = useState(t.wizard.defaultSubtitle);
  const [subtitleEdited, setSubtitleEdited] = useState(false);

  useEffect(() => {
    if (!subtitleEdited) {
      setBoardSubtitle(t.wizard.defaultSubtitle);
    }
  }, [t.wizard.defaultSubtitle, subtitleEdited]);

  // Step 2: Parents (1 required, optional 2nd — max 2)
  const [parent1, setParent1] = useState<ParentDraft>({
    name: "",
    colorKey: "terracotta",
    pin: "",
    confirmPin: "",
  });
  const [hasSecondParent, setHasSecondParent] = useState(false);
  const [parent2, setParent2] = useState<ParentDraft>({
    name: "",
    colorKey: "cobalt",
    pin: "",
    confirmPin: "",
  });

  // Step 3: Children (optional, 0 or more)
  const [children, setChildren] = useState<SetupChildInput[]>([]);
  const [childName, setChildName] = useState("");
  const [childColor, setChildColor] = useState<MemberColorKey>("forest");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const steps = [
    { id: 1, label: t.wizard.steps.household },
    { id: 2, label: t.wizard.steps.parents },
    { id: 3, label: t.wizard.steps.children },
  ] as const;

  const pickNextUnusedColor = (currentChildren: SetupChildInput[]): MemberColorKey => {
    const used = new Set<MemberColorKey>([
      parent1.colorKey,
      ...(hasSecondParent ? [parent2.colorKey] : []),
      ...currentChildren.map((c) => c.colorKey),
    ]);
    const free = MEMBER_COLOR_PRESETS.find((p) => !used.has(p.key));
    return free?.key ?? "ochre";
  };

  const validateStep1 = (): boolean => {
    if (!householdName.trim()) {
      setError(t.wizard.errHouseholdRequired);
      return false;
    }
    setError(null);
    return true;
  };

  const validateParent = (draft: ParentDraft, label: string): string | null => {
    if (!draft.name.trim()) return t.wizard.errParentName(label);
    if (!/^\d{4}$/.test(draft.pin)) return t.wizard.errParentPinDigits(label);
    if (draft.pin !== draft.confirmPin) return t.wizard.errParentPinMismatch(label);
    return null;
  };

  const validateStep2 = (): boolean => {
    const err1 = validateParent(parent1, t.wizard.parent1Short);
    if (err1) {
      setError(err1);
      return false;
    }
    if (hasSecondParent) {
      const err2 = validateParent(parent2, t.wizard.parent2Short);
      if (err2) {
        setError(err2);
        return false;
      }
    }
    setError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      setChildColor(pickNextUnusedColor(children));
      setStep(3);
    }
  };

  const handleAddChild = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = childName.trim();
    if (!cleaned) return;
    const nextList: SetupChildInput[] = [...children, { name: cleaned, colorKey: childColor }];
    setChildren(nextList);
    setChildName("");
    setChildColor(pickNextUnusedColor(nextList));
    setError(null);
  };

  const handleRemoveChild = (index: number) => {
    setChildren((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleFinish = async () => {
    if (!validateStep1() || !validateStep2()) return;

    const finalChildren = [...children];
    if (childName.trim()) {
      finalChildren.push({ name: childName.trim(), colorKey: childColor });
    }

    const parents = [
      {
        name: parent1.name.trim(),
        colorKey: parent1.colorKey,
        pin: parent1.pin,
      },
      ...(hasSecondParent
        ? [
            {
              name: parent2.name.trim(),
              colorKey: parent2.colorKey,
              pin: parent2.pin,
            },
          ]
        : []),
    ];

    setSubmitting(true);
    setError(null);
    try {
      await onComplete({
        householdName: householdName.trim(),
        boardSubtitle: boardSubtitle.trim() || t.wizard.defaultSubtitle,
        parents,
        children: finalChildren,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
      setSubmitting(false);
    }
  };

  const renderColorPicker = (
    selected: MemberColorKey,
    onSelect: (key: MemberColorKey) => void,
  ) => (
    <div className="flex flex-wrap gap-1.5">
      {MEMBER_COLOR_PRESETS.map((preset) => {
        const isSelected = selected === preset.key;
        const colors = getMemberColorStyle(preset.key);
        return (
          <button
            key={preset.key}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(preset.key)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
              isSelected
                ? "border-primary bg-surface-container-lowest ring-1 ring-primary text-on-surface"
                : "border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full" style={colors.dotStyle} aria-hidden="true" />
            <span>{t.colors[preset.key]}</span>
          </button>
        );
      })}
    </div>
  );

  const themeLabel = theme === "dark" ? t.common.switchToLight : t.common.switchToDark;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="max-w-3xl w-full mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg flex-1 justify-center">
        {/* Top Brand + Language + Theme Toggle */}
        <header className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
                home_work
              </span>
            </div>
            <div>
              <h1 className="font-headline text-headline-lg text-on-surface">
                {t.wizard.welcomeTitle}
              </h1>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.wizard.welcomeSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <LanguageToggle />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {theme === "dark" ? "light_mode" : "dark_mode"}
              </span>
            </button>
          </div>
        </header>

        {/* Step Indicator */}
        <nav aria-label={t.wizard.stepsAria} className="grid grid-cols-3 gap-gutter-sm">
          {steps.map((s) => {
            const isActive = step === s.id;
            const isCompleted = step > s.id;
            return (
              <div
                key={s.id}
                className={`px-3 py-2.5 rounded-md border flex items-center gap-2.5 transition-colors ${
                  isActive
                    ? "bg-surface-container-lowest border-primary ring-1 ring-primary"
                    : isCompleted
                      ? "bg-surface-container-low border-outline-variant"
                      : "bg-surface-container-low/50 border-outline-variant/60 opacity-75"
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-mono text-mono-md shrink-0 ${
                    isActive
                      ? "bg-primary text-on-primary"
                      : isCompleted
                        ? "bg-secondary text-on-secondary"
                        : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {isCompleted ? "✓" : s.id}
                </span>
                <span className="font-label text-label-sm sm:text-label-lg text-on-surface truncate">
                  {s.label}
                </span>
              </div>
            );
          })}
        </nav>

        {/* Main Card */}
        <main className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg animate-surface-enter">
          {error && (
            <div className="px-3.5 py-2.5 rounded bg-error-container text-on-error-container font-label text-label-sm">
              {error}
            </div>
          )}

          {/* STEP 1: HOUSEHOLD */}
          {step === 1 && (
            <div className="flex flex-col gap-gutter-md">
              <div>
                <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                  {t.wizard.stepOf(1, 3)}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface mt-0.5">
                  {t.wizard.s1Title}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-1">
                  {t.wizard.s1Desc}
                </p>
              </div>

              <div className="flex flex-col gap-gutter-md mt-1">
                <div>
                  <label
                    htmlFor="wizard-household-name"
                    className="block font-label text-label-lg text-on-surface mb-1"
                  >
                    {t.wizard.householdNameLabel}
                  </label>
                  <input
                    id="wizard-household-name"
                    type="text"
                    maxLength={60}
                    autoFocus
                    value={householdName}
                    onChange={(e) => {
                      setHouseholdName(e.target.value);
                      setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleNext();
                      }
                    }}
                    placeholder={t.wizard.householdNamePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="wizard-board-subtitle"
                    className="block font-label text-label-lg text-on-surface mb-1"
                  >
                    {t.wizard.boardSubtitleLabel}
                  </label>
                  <input
                    id="wizard-board-subtitle"
                    type="text"
                    maxLength={60}
                    value={boardSubtitle}
                    onChange={(e) => {
                      setBoardSubtitle(e.target.value);
                      setSubtitleEdited(true);
                    }}
                    placeholder={t.wizard.boardSubtitlePlaceholder}
                    className="w-full px-3.5 py-2.5 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PARENTS & PINS */}
          {step === 2 && (
            <div className="flex flex-col gap-gutter-md">
              <div>
                <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                  {t.wizard.stepOf(2, 3)}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface mt-0.5">
                  {t.wizard.s2Title}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-1">
                  {t.wizard.s2Desc}
                </p>
              </div>

              {/* Parent 1 Card */}
              <div className="p-gutter-md rounded border border-outline-variant bg-surface-container-low flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-title-md text-on-surface">
                    {t.wizard.parent1Title}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                    {t.roles.adminBadge}
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="p1-name"
                    className="block font-label text-label-sm text-on-surface mb-1"
                  >
                    {t.wizard.nameLabel}
                  </label>
                  <input
                    id="p1-name"
                    type="text"
                    maxLength={32}
                    value={parent1.name}
                    onChange={(e) => {
                      setParent1((p) => ({ ...p, name: e.target.value }));
                      setError(null);
                    }}
                    placeholder={t.wizard.parent1Placeholder}
                    className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>

                <div>
                  <span className="block font-label text-label-sm text-on-surface mb-1.5">
                    {t.wizard.colorLabel}
                  </span>
                  {renderColorPicker(parent1.colorKey, (key) =>
                    setParent1((p) => ({ ...p, colorKey: key })),
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="p1-pin"
                      className="block font-label text-label-sm text-on-surface mb-1"
                    >
                      {t.wizard.pinLabel}
                    </label>
                    <input
                      id="p1-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="••••"
                      value={parent1.pin}
                      onChange={(e) => {
                        setParent1((p) => ({
                          ...p,
                          pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                        }));
                        setError(null);
                      }}
                      className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="p1-pin-confirm"
                      className="block font-label text-label-sm text-on-surface mb-1"
                    >
                      {t.wizard.confirmPinLabel}
                    </label>
                    <input
                      id="p1-pin-confirm"
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="••••"
                      value={parent1.confirmPin}
                      onChange={(e) => {
                        setParent1((p) => ({
                          ...p,
                          confirmPin: e.target.value.replace(/\D/g, "").slice(0, 4),
                        }));
                        setError(null);
                      }}
                      className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Parent 2 */}
              {!hasSecondParent ? (
                <button
                  type="button"
                  onClick={() => {
                    setHasSecondParent(true);
                    setError(null);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded border border-dashed border-outline text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    person_add
                  </span>
                  <span>{t.wizard.addSecondParent}</span>
                </button>
              ) : (
                <div className="p-gutter-md rounded border border-outline-variant bg-surface-container-low flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-title text-title-md text-on-surface">
                      {t.wizard.parent2Title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        setHasSecondParent(false);
                        setError(null);
                      }}
                      className="font-label text-label-sm text-on-surface-variant hover:text-error cursor-pointer"
                    >
                      {t.common.remove}
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="p2-name"
                      className="block font-label text-label-sm text-on-surface mb-1"
                    >
                      {t.wizard.nameLabel}
                    </label>
                    <input
                      id="p2-name"
                      type="text"
                      maxLength={32}
                      value={parent2.name}
                      onChange={(e) => {
                        setParent2((p) => ({ ...p, name: e.target.value }));
                        setError(null);
                      }}
                      placeholder={t.wizard.parent2Placeholder}
                      className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <span className="block font-label text-label-sm text-on-surface mb-1.5">
                      {t.wizard.colorLabel}
                    </span>
                    {renderColorPicker(parent2.colorKey, (key) =>
                      setParent2((p) => ({ ...p, colorKey: key })),
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="p2-pin"
                        className="block font-label text-label-sm text-on-surface mb-1"
                      >
                        {t.wizard.pinLabel}
                      </label>
                      <input
                        id="p2-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="••••"
                        value={parent2.pin}
                        onChange={(e) => {
                          setParent2((p) => ({
                            ...p,
                            pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                          }));
                          setError(null);
                        }}
                        className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="p2-pin-confirm"
                        className="block font-label text-label-sm text-on-surface mb-1"
                      >
                        {t.wizard.confirmPinLabel}
                      </label>
                      <input
                        id="p2-pin-confirm"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="••••"
                        value={parent2.confirmPin}
                        onChange={(e) => {
                          setParent2((p) => ({
                            ...p,
                            confirmPin: e.target.value.replace(/\D/g, "").slice(0, 4),
                          }));
                          setError(null);
                        }}
                        className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: CHILDREN */}
          {step === 3 && (
            <div className="flex flex-col gap-gutter-md">
              <div>
                <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                  {t.wizard.stepOf(3, 3)}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface mt-0.5">
                  {t.wizard.s3Title}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-1">
                  {t.wizard.s3Desc}
                </p>
              </div>

              <form
                onSubmit={handleAddChild}
                className="p-gutter-md rounded border border-outline-variant bg-surface-container-low flex flex-col gap-3"
              >
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1">
                    <label
                      htmlFor="wizard-child-name"
                      className="block font-label text-label-sm text-on-surface mb-1"
                    >
                      {t.wizard.childNameLabel}
                    </label>
                    <input
                      id="wizard-child-name"
                      type="text"
                      maxLength={32}
                      value={childName}
                      onChange={(e) => setChildName(e.target.value)}
                      placeholder={t.wizard.childNamePlaceholder}
                      className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={!childName.trim()}
                      className="w-full sm:w-auto px-4 py-2 rounded bg-secondary text-on-secondary font-label text-label-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {t.wizard.addChildBtn}
                    </button>
                  </div>
                </div>

                <div>
                  <span className="block font-label text-label-sm text-on-surface mb-1.5">
                    {t.wizard.colorLabel}
                  </span>
                  {renderColorPicker(childColor, setChildColor)}
                </div>
              </form>

              {/* Added Children List */}
              {children.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                    {t.wizard.addedChildrenHeader(children.length)}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {children.map((child, idx) => {
                      const colors = getMemberColorStyle(child.colorKey);
                      return (
                        <span
                          key={`${child.name}-${idx}`}
                          className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full border border-outline-variant bg-surface"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={colors.dotStyle}
                            aria-hidden="true"
                          />
                          <span className="font-label text-label-lg text-on-surface">
                            {child.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveChild(idx)}
                            aria-label={`${t.common.remove} ${child.name}`}
                            className="inline-flex items-center justify-center w-5 h-5 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              close
                            </span>
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.wizard.noChildrenYet}
                </p>
              )}

              {/* Quick Setup Summary */}
              <div className="p-gutter-md rounded border border-outline-variant bg-surface flex flex-col gap-2">
                <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                  {t.wizard.readyHeader}
                </span>
                <p className="font-title text-title-md text-on-surface">
                  {householdName.trim()}
                  {boardSubtitle.trim() ? ` · ${boardSubtitle.trim()}` : ""}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  {[parent1, ...(hasSecondParent ? [parent2] : [])].map((p, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm"
                      style={getMemberColorStyle(p.colorKey).badgeStyle}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={getMemberColorStyle(p.colorKey).dotStyle}
                      />
                      <span>
                        {p.name.trim()} ({t.wizard.parentPinSetTag})
                      </span>
                    </span>
                  ))}
                  {children.map((c, idx) => (
                    <span
                      key={`sum-c-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm"
                      style={getMemberColorStyle(c.colorKey).badgeStyle}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={getMemberColorStyle(c.colorKey).dotStyle}
                      />
                      <span>
                        {c.name} ({roleLabel("Kid")})
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <footer className="flex items-center justify-between gap-2 pt-4 border-t border-outline-variant">
            <div>
              {step > 1 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setError(null);
                    setStep((prev) => (prev === 3 ? 2 : 1));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>{t.common.back}</span>
                </button>
              )}
            </div>

            <div>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container cursor-pointer"
                >
                  <span>{t.common.continue}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinish()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{submitting ? t.wizard.settingUp : t.wizard.launchBtn}</span>
                </button>
              )}
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
