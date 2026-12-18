export type MemberRole = "Parent" | "Kid";

export type MemberColorKey =
  | "terracotta"
  | "cobalt"
  | "forest"
  | "ochre"
  | "plum"
  | "teal"
  | "rose"
  | "slate";

export interface MemberColorPreset {
  key: MemberColorKey;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const MEMBER_COLOR_PRESETS: MemberColorPreset[] = [
  { key: "terracotta", label: "Terracotta", swatchLight: "#B84A27", swatchDark: "#F28C6B" },
  { key: "cobalt", label: "Cobalt", swatchLight: "#1D4ED8", swatchDark: "#7AA8FF" },
  { key: "forest", label: "Forest", swatchLight: "#15803D", swatchDark: "#6EE7A0" },
  { key: "ochre", label: "Ochre", swatchLight: "#B45309", swatchDark: "#FBBF5A" },
  { key: "plum", label: "Plum", swatchLight: "#7E22CE", swatchDark: "#C894FF" },
  { key: "teal", label: "Teal", swatchLight: "#0F766E", swatchDark: "#5EEAD4" },
  { key: "rose", label: "Rose", swatchLight: "#BE123C", swatchDark: "#FDA4AF" },
  { key: "slate", label: "Slate", swatchLight: "#475569", swatchDark: "#94A3B8" },
];

export const VALID_COLOR_KEYS = new Set<string>(
  MEMBER_COLOR_PRESETS.map((preset) => preset.key),
);

export const MAX_PARENTS = 2;

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  colorKey: MemberColorKey;
  hasPin: boolean;
  sortOrder: number;
}

export interface ActiveParent {
  id: string;
  name: string;
}

export type RecurrenceType = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export const MAX_RECURRENCE_OCCURRENCES = 999;

export const MAX_NOTE_LINES = 5; // Up to 4 line breaks
export const MAX_NOTE_LENGTH = 240;

/** Keeps a note within the line and length limits, leaving surrounding whitespace alone (used while typing). */
export function clampNote(value: string): string {
  const lines = value.replace(/\r\n?/g, "\n").split("\n").slice(0, MAX_NOTE_LINES);
  return lines.join("\n").slice(0, MAX_NOTE_LENGTH);
}

/** Reads a note from a request body: a string within the limits, without surrounding whitespace. */
export function normalizeNote(value: unknown): string {
  return typeof value === "string" ? clampNote(value).trim() : "";
}

export interface Task {
  id: string;
  title: string;
  note: string;
  memberId: string;
  dueDate: string; // YYYY-MM-DD (start date for recurring chores)
  recurrenceType: RecurrenceType;
  recurrenceDays: number[]; // 0=Sun .. 6=Sat (used when recurrenceType === 'weekly')
  recurrenceEndDate: string | null; // YYYY-MM-DD; last date a recurring chore can occur (inclusive)
  recurrenceEndAfter: number | null; // Stop a recurring chore after this many occurrences
  completed: boolean; // Used for one-time tasks
  completedAt: string | null; // YYYY-MM-DD for one-time tasks
  completedDates: string[]; // YYYY-MM-DD[] for recurring tasks
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string;
  memberId: string; // "family" or Member.id
  note: string;
  createdAt: string;
}

export interface HouseholdSettings {
  householdName: string;
  setupCompleted: boolean;
}

export interface BoardSnapshot {
  settings: HouseholdSettings;
  members: Member[];
  tasks: Task[];
  events: CalendarEvent[];
}

export interface SetupParentInput {
  name: string;
  colorKey: MemberColorKey;
  pin: string;
}

export interface SetupChildInput {
  name: string;
  colorKey: MemberColorKey;
}

export interface SetupPayload {
  householdName: string;
  parents: SetupParentInput[];
  children: SetupChildInput[];
}
