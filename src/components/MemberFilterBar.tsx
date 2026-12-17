import type { Member } from "../../shared/types";
import { useLanguage } from "../i18n";
import { getMemberColorStyle } from "../utils/memberColors";

interface MemberFilterBarProps {
  members: Member[];
  selectedMember: string;
  onSelectMember: (memberId: string) => void;
}

export function MemberFilterBar({
  members,
  selectedMember,
  onSelectMember,
}: MemberFilterBarProps) {
  const { t } = useLanguage();
  const activeMember = members.find((m) => m.id === selectedMember);

  return (
    <div className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-outline-variant">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
          {t.filter.title}
        </span>
        <span className="font-body text-body-md text-on-surface-variant">
          {activeMember ? t.filter.filteredBy(activeMember.name) : t.filter.showingAll}
        </span>
      </div>

      <div
        className="flex flex-wrap items-center gap-gutter-sm"
        role="group"
        aria-label={t.filter.ariaGroup}
      >
        <button
          type="button"
          aria-pressed={selectedMember === "all"}
          onClick={() => onSelectMember("all")}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-label text-label-lg transition-colors duration-100 ease-out cursor-pointer ${
            selectedMember === "all"
              ? "bg-inverse-surface text-inverse-on-surface border-inverse-surface"
              : "bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low"
          }`}
        >
          <span>{t.common.allFamily}</span>
        </button>

        {members.map((member) => {
          const isSelected = selectedMember === member.id;
          const colors = getMemberColorStyle(member.colorKey);
          return (
            <button
              key={member.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectMember(member.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-label text-label-lg transition-colors duration-100 ease-out cursor-pointer ${
                isSelected
                  ? "bg-inverse-surface text-inverse-on-surface border-inverse-surface"
                  : "bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={colors.dotStyle}
                aria-hidden="true"
              />
              <span>{member.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
