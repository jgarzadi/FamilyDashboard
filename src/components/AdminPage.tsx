import { useEffect, useState, type FormEvent } from "react";
import {
  MAX_PARENTS,
  MEMBER_COLOR_PRESETS,
  type ActiveParent,
  type HouseholdSettings,
  type Member,
  type MemberColorKey,
  type MemberRole,
} from "../../shared/types";
import type { ThemeMode } from "../hooks/useTheme";
import { useLanguage } from "../i18n";
import { getMemberColorStyle } from "../utils/memberColors";
import { LanguageToggle } from "./LanguageToggle";

interface AdminPageProps {
  settings: HouseholdSettings;
  members: Member[];
  activeParent: ActiveParent | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToBoard: () => void;
  onLockParentMode: () => void;
  onUpdateSettings: (payload: { householdName: string; boardSubtitle: string }) => Promise<void>;
  onCreateMember: (payload: {
    name: string;
    role: MemberRole;
    colorKey: MemberColorKey;
    pin?: string;
  }) => Promise<void>;
  onUpdateMember: (
    id: string,
    payload: {
      name: string;
      role: MemberRole;
      colorKey: MemberColorKey;
      pin?: string;
      sortOrder?: number;
    },
  ) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
}

export function AdminPage({
  settings,
  members,
  activeParent,
  theme,
  onToggleTheme,
  onBackToBoard,
  onLockParentMode,
  onUpdateSettings,
  onCreateMember,
  onUpdateMember,
  onDeleteMember,
}: AdminPageProps) {
  const { t, roleLabel } = useLanguage();
  const parents = members.filter((m) => m.role === "Parent");
  const children = members.filter((m) => m.role === "Kid");
  const parentLimitReached = parents.length >= MAX_PARENTS;

  // Household form
  const [householdName, setHouseholdName] = useState(settings.householdName);
  const [boardSubtitle, setBoardSubtitle] = useState(settings.boardSubtitle);
  const [householdSavedMsg, setHouseholdSavedMsg] = useState<string | null>(null);
  const [householdError, setHouseholdError] = useState<string | null>(null);
  const [savingHousehold, setSavingHousehold] = useState(false);

  // Member add/edit form
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState<MemberRole>("Kid");
  const [colorKey, setColorKey] = useState<MemberColorKey>("forest");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [memberMsg, setMemberMsg] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [savingMember, setSavingMember] = useState(false);

  useEffect(() => {
    setHouseholdName(settings.householdName);
    setBoardSubtitle(settings.boardSubtitle);
  }, [settings]);

  const pickUnusedColor = (): MemberColorKey => {
    const used = new Set(members.map((m) => m.colorKey));
    const free = MEMBER_COLOR_PRESETS.find((p) => !used.has(p.key));
    return free?.key ?? "plum";
  };

  const resetMemberForm = (defaultRole: MemberRole = "Kid") => {
    setEditingMember(null);
    setName("");
    setRole(defaultRole === "Parent" && parentLimitReached ? "Kid" : defaultRole);
    setColorKey(pickUnusedColor());
    setPin("");
    setConfirmPin("");
    setMemberError(null);
  };

  const startEditMember = (member: Member) => {
    setEditingMember(member);
    setName(member.name);
    setRole(member.role);
    setColorKey(member.colorKey);
    setPin("");
    setConfirmPin("");
    setMemberMsg(null);
    setMemberError(null);
  };

  const isEditingParent = editingMember?.role === "Parent";
  const canSelectParentRole = isEditingParent || !parentLimitReached;
  const canDemoteToKid = !isEditingParent || parents.length > 1;
  const pinRequired =
    role === "Parent" && (!editingMember || editingMember.role !== "Parent" || !editingMember.hasPin);

  const handleSaveHousehold = async (e: FormEvent) => {
    e.preventDefault();
    setHouseholdSavedMsg(null);
    setHouseholdError(null);
    setSavingHousehold(true);
    try {
      await onUpdateSettings({
        householdName: householdName.trim(),
        boardSubtitle: boardSubtitle.trim() || t.wizard.defaultSubtitle,
      });
      setHouseholdSavedMsg(t.admin.householdSaved);
    } catch (err) {
      setHouseholdError(err instanceof Error ? err.message : "Error");
    } finally {
      setSavingHousehold(false);
    }
  };

  const handleSaveMember = async (e: FormEvent) => {
    e.preventDefault();
    setMemberMsg(null);
    setMemberError(null);

    if (!name.trim()) {
      setMemberError(t.admin.errNameRequired);
      return;
    }

    if (role === "Parent") {
      if (pinRequired && !/^\d{4}$/.test(pin)) {
        setMemberError(t.admin.errPinRequired);
        return;
      }
      if (pin.length > 0 && !/^\d{4}$/.test(pin)) {
        setMemberError(t.admin.errPinDigits);
        return;
      }
      if (pin.length > 0 && pin !== confirmPin) {
        setMemberError(t.admin.errPinMismatch);
        return;
      }
    }

    setSavingMember(true);
    try {
      if (editingMember) {
        await onUpdateMember(editingMember.id, {
          name: name.trim(),
          role,
          colorKey,
          ...(role === "Parent" && pin.length > 0 ? { pin } : {}),
        });
        setMemberMsg(t.admin.msgMemberUpdated(name.trim()));
      } else {
        await onCreateMember({
          name: name.trim(),
          role,
          colorKey,
          ...(role === "Parent" ? { pin } : {}),
        });
        setMemberMsg(t.admin.msgMemberAdded(name.trim()));
      }
      resetMemberForm("Kid");
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "Error");
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (member: Member) => {
    const confirmText =
      member.role === "Parent"
        ? t.admin.confirmRemoveParent(member.name)
        : t.admin.confirmRemoveChild(member.name);
    if (!window.confirm(confirmText)) return;

    setMemberMsg(null);
    setMemberError(null);
    try {
      await onDeleteMember(member.id);
      if (editingMember?.id === member.id) {
        resetMemberForm("Kid");
      }
      setMemberMsg(t.admin.msgMemberRemoved(member.name));
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "Error");
    }
  };

  const themeLabel = theme === "dark" ? t.common.switchToLight : t.common.switchToDark;

  return (
    <div className="min-h-screen flex flex-col max-w-[1280px] mx-auto px-gutter-md sm:px-gutter-lg py-gutter-md gap-gutter-lg animate-surface-enter">
      {/* Top Admin Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-md pb-gutter-md border-b border-outline-variant">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={onBackToBoard}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>{t.admin.backToBoard}</span>
          </button>

          <div>
            <h1 className="font-headline text-headline-lg text-on-surface leading-tight">
              {t.admin.title}
            </h1>
            <p className="font-mono text-mono-md text-on-surface-variant">
              {activeParent ? t.admin.unlockedAs(activeParent.name) : t.admin.parentMode} ·{" "}
              {t.admin.subtitleSuffix}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <LanguageToggle />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={themeLabel}
            title={themeLabel}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {theme === "dark" ? "light_mode" : "dark_mode"}
            </span>
          </button>

          <button
            type="button"
            onClick={onLockParentMode}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-secondary-container border border-secondary text-on-secondary-container font-label text-label-lg hover:opacity-90 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              lock
            </span>
            <span>{t.admin.lockAndExit}</span>
          </button>
        </div>
      </header>

      {/* Main 12-col Admin Grid */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start flex-1">
        {/* Left Column (7/12): Parents & Children Directory */}
        <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
          {/* Parents Section */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant">
              <div>
                <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                  {t.admin.adminAccessEyebrow}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {t.admin.parentsHeading(parents.length, MAX_PARENTS)}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.admin.parentsDesc}
                </p>
              </div>

              <button
                type="button"
                disabled={parentLimitReached}
                onClick={() => resetMemberForm("Parent")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-sm hover:bg-primary-container hover:text-on-primary-container disabled:opacity-45 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  person_add
                </span>
                <span>
                  {parentLimitReached ? t.admin.maxParentsBtn : t.admin.addParentBtn}
                </span>
              </button>
            </header>

            <div className="flex flex-col gap-gutter-sm">
              {parents.map((parent) => {
                const colors = getMemberColorStyle(parent.colorKey);
                const isSelected = editingMember?.id === parent.id;
                const isSelf = activeParent?.id === parent.id;
                const canRemove = parents.length > 1;

                return (
                  <div
                    key={parent.id}
                    className={`p-3.5 rounded border flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? "bg-surface-container-low border-primary ring-1 ring-primary"
                        : "bg-surface border-outline-variant"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0"
                        style={colors.dotStyle}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-title text-title-md text-on-surface truncate">
                            {parent.name}
                          </span>
                          {isSelf && (
                            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-[11px]">
                              {t.admin.signedIn}
                            </span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-mono-md text-on-surface-variant">
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                            pin
                          </span>
                          <span>{parent.hasPin ? t.admin.pinActive : t.admin.noPin}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditMember(parent)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm hover:bg-surface-container-low cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          edit
                        </span>
                        <span>{t.admin.editPinBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canRemove}
                        title={
                          canRemove
                            ? `${t.common.remove} ${parent.name}`
                            : t.admin.keepOneParentTooltip
                        }
                        onClick={() => void handleDeleteMember(parent)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant text-on-surface-variant hover:bg-error-container hover:text-on-error-container disabled:opacity-35 cursor-pointer"
                        aria-label={`${t.common.remove} ${parent.name}`}
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Children Section */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant">
              <div>
                <span className="font-label text-label-sm text-secondary uppercase tracking-wider">
                  {t.admin.familyLanesEyebrow}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {t.admin.childrenHeading(children.length)}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.admin.childrenDesc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => resetMemberForm("Kid")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add
                </span>
                <span>{t.admin.addChildBtn}</span>
              </button>
            </header>

            {children.length === 0 ? (
              <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  {t.admin.noChildren}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {children.map((child) => {
                  const colors = getMemberColorStyle(child.colorKey);
                  const isSelected = editingMember?.id === child.id;
                  return (
                    <div
                      key={child.id}
                      className={`p-3.5 rounded border flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? "bg-surface-container-low border-primary ring-1 ring-primary"
                          : "bg-surface border-outline-variant"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full shrink-0"
                          style={colors.dotStyle}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface truncate">
                            {child.name}
                          </p>
                          <span
                            className="inline-block px-2 py-0.5 rounded-full font-label text-[11px]"
                            style={colors.badgeStyle}
                          >
                            {roleLabel("Kid")}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditMember(child)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-sm hover:bg-surface-container-low cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            edit
                          </span>
                          <span>{t.common.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMember(child)}
                          className="inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant text-on-surface-variant hover:bg-error-container hover:text-on-error-container cursor-pointer"
                          aria-label={`${t.common.remove} ${child.name}`}
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column (5/12): Member Editor + Household Settings */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Add / Edit Member Card */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2 pb-gutter-sm border-b border-outline-variant">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  {editingMember
                    ? t.admin.editMemberTitle(editingMember.name)
                    : t.admin.addMemberTitle}
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  {editingMember ? t.admin.editMemberDesc : t.admin.addMemberDesc}
                </p>
              </div>
              {editingMember && (
                <button
                  type="button"
                  onClick={() => resetMemberForm("Kid")}
                  className="font-label text-label-sm text-on-surface-variant hover:text-on-surface underline cursor-pointer shrink-0"
                >
                  {t.admin.newMemberLink}
                </button>
              )}
            </header>

            {memberMsg && (
              <div className="px-3 py-2 rounded bg-success-bg text-success-text font-label text-label-sm">
                {memberMsg}
              </div>
            )}
            {memberError && (
              <div className="px-3 py-2 rounded bg-error-container text-on-error-container font-label text-label-sm">
                {memberError}
              </div>
            )}

            <form onSubmit={handleSaveMember} className="flex flex-col gap-gutter-md">
              <div>
                <label
                  htmlFor="admin-member-name"
                  className="block font-label text-label-lg text-on-surface mb-1"
                >
                  {t.admin.nameLabel}
                </label>
                <input
                  id="admin-member-name"
                  type="text"
                  required
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.admin.namePlaceholder}
                  className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <span className="block font-label text-label-lg text-on-surface mb-1.5">
                  {t.admin.roleLabel}
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canDemoteToKid}
                    aria-pressed={role === "Kid"}
                    onClick={() => setRole("Kid")}
                    className={`px-3 py-2 rounded border font-label text-label-lg transition-colors cursor-pointer disabled:opacity-45 ${
                      role === "Kid"
                        ? "bg-inverse-surface text-inverse-on-surface border-inverse-surface"
                        : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low"
                    }`}
                  >
                    {roleLabel("Kid")}
                  </button>
                  <button
                    type="button"
                    disabled={!canSelectParentRole}
                    aria-pressed={role === "Parent"}
                    onClick={() => setRole("Parent")}
                    className={`px-3 py-2 rounded border font-label text-label-lg transition-colors cursor-pointer disabled:opacity-45 ${
                      role === "Parent"
                        ? "bg-inverse-surface text-inverse-on-surface border-inverse-surface"
                        : "bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low"
                    }`}
                  >
                    {roleLabel("Parent")} {!canSelectParentRole ? "(2/2)" : ""}
                  </button>
                </div>
              </div>

              <div>
                <span className="block font-label text-label-lg text-on-surface mb-1.5">
                  {t.admin.colorLabel}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MEMBER_COLOR_PRESETS.map((preset) => {
                    const selected = colorKey === preset.key;
                    const colors = getMemberColorStyle(preset.key);
                    return (
                      <button
                        key={preset.key}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setColorKey(preset.key)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-label text-label-sm transition-colors cursor-pointer ${
                          selected
                            ? "border-primary bg-surface-container-lowest ring-1 ring-primary text-on-surface"
                            : "border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={colors.dotStyle}
                          aria-hidden="true"
                        />
                        <span>{t.colors[preset.key]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {role === "Parent" && (
                <div className="p-3.5 rounded border border-outline-variant bg-surface-container-low flex flex-col gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                      pin
                    </span>
                    <span className="font-label text-label-lg text-on-surface">
                      {pinRequired ? t.admin.setPinTitle : t.admin.changePinTitle}
                    </span>
                  </div>
                  {!pinRequired && (
                    <p className="font-body text-body-md text-on-surface-variant -mt-1.5">
                      {t.admin.keepCurrentPinHint}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="admin-member-pin"
                        className="block font-label text-label-sm text-on-surface mb-1"
                      >
                        {t.admin.pinLabel}
                      </label>
                      <input
                        id="admin-member-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        required={pinRequired}
                        placeholder="••••"
                        value={pin}
                        onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="admin-member-pin-confirm"
                        className="block font-label text-label-sm text-on-surface mb-1"
                      >
                        {t.admin.confirmPinLabel}
                      </label>
                      <input
                        id="admin-member-pin-confirm"
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        required={pinRequired || pin.length > 0}
                        placeholder="••••"
                        value={confirmPin}
                        onChange={(e) =>
                          setConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-mono text-body-lg tracking-widest focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
                {editingMember && (
                  <button
                    type="button"
                    onClick={() => resetMemberForm("Kid")}
                    className="px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingMember}
                  className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {savingMember
                    ? t.admin.saving
                    : editingMember
                      ? t.admin.saveMemberBtn
                      : t.admin.addRoleBtn(roleLabel(role))}
                </button>
              </div>
            </form>
          </section>

          {/* Household Details Card */}
          <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="pb-gutter-sm border-b border-outline-variant">
              <h2 className="font-headline text-headline-md text-on-surface">
                {t.admin.householdCardTitle}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                {t.admin.householdCardDesc}
              </p>
            </header>

            {householdSavedMsg && (
              <div className="px-3 py-2 rounded bg-success-bg text-success-text font-label text-label-sm">
                {householdSavedMsg}
              </div>
            )}
            {householdError && (
              <div className="px-3 py-2 rounded bg-error-container text-on-error-container font-label text-label-sm">
                {householdError}
              </div>
            )}

            <form onSubmit={handleSaveHousehold} className="flex flex-col gap-gutter-md">
              <div>
                <label
                  htmlFor="admin-household-name"
                  className="block font-label text-label-lg text-on-surface mb-1"
                >
                  {t.wizard.householdNameLabel}
                </label>
                <input
                  id="admin-household-name"
                  type="text"
                  required
                  maxLength={60}
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-board-subtitle"
                  className="block font-label text-label-lg text-on-surface mb-1"
                >
                  {t.wizard.boardSubtitleLabel}
                </label>
                <input
                  id="admin-board-subtitle"
                  type="text"
                  maxLength={60}
                  value={boardSubtitle}
                  onChange={(e) => setBoardSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded border border-outline-variant bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="flex justify-end pt-2 border-t border-outline-variant">
                <button
                  type="submit"
                  disabled={savingHousehold}
                  className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {savingHousehold ? t.admin.saving : t.admin.saveHouseholdBtn}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
