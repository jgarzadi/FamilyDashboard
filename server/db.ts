import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  ActiveParent,
  BoardSnapshot,
  CalendarEvent,
  HouseholdSettings,
  Member,
  MemberColorKey,
  MemberRole,
  RecurrenceType,
  Task,
} from "../shared/types.js";

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 32).toString("hex");
}

export function createPinRecord(pin: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString("hex");
  return { hash: hashPin(pin, salt), salt };
}

export function verifyPinRecord(pin: string, hash: string, salt: string): boolean {
  const computed = Buffer.from(hashPin(pin, salt), "hex");
  const expected = Buffer.from(hash, "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

const dataDir = path.resolve(process.env.HEARTHBOARD_DATA_DIR || path.join(process.cwd(), "data"));
fs.mkdirSync(dataDir, { recursive: true });

export const dbPath = path.join(dataDir, "hearthboard.db");
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

// If upgrading from an older schema (e.g., before per-parent PINs and setup_completed),
// reset tables cleanly so the Welcome Wizard starts with a valid empty schema.
function migrateLegacySchemaIfNeeded(): void {
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as Array<{ name: string }>;
  const memberCols = db.prepare("PRAGMA table_info(members)").all() as Array<{ name: string }>;

  const hasLegacySettings =
    settingsCols.length > 0 && !settingsCols.some((c) => c.name === "setup_completed");
  const hasLegacyMembers =
    memberCols.length > 0 && !memberCols.some((c) => c.name === "pin_hash");

  if (hasLegacySettings || hasLegacyMembers) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS task_completions;
      DROP TABLE IF EXISTS tasks;
      DROP TABLE IF EXISTS events;
      DROP TABLE IF EXISTS members;
      DROP TABLE IF EXISTS settings;
      PRAGMA foreign_keys = ON;
    `);
  }
}

migrateLegacySchemaIfNeeded();

// Note: databases created before the board location was removed may still hold a
// legacy `board_subtitle` column in `settings`. It is no longer read or written.
// Shared by fresh databases and by the tasks-table migration below so the two never drift apart.
function createTasksTableSql(tableName: string): string {
  return `
    CREATE TABLE IF NOT EXISTS ${tableName} (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      member_id TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
      due_date TEXT NOT NULL,
      recurrence_type TEXT NOT NULL DEFAULT 'none' CHECK (recurrence_type IN ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
      recurrence_days TEXT NOT NULL DEFAULT '[]',
      recurrence_end_date TEXT,
      recurrence_end_after INTEGER,
      completed INTEGER NOT NULL DEFAULT 0,
      completed_at TEXT,
      created_at TEXT NOT NULL
    );`;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    household_name TEXT NOT NULL DEFAULT 'Family Board',
    setup_completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('Parent', 'Kid')),
    color_key TEXT NOT NULL,
    pin_hash TEXT,
    pin_salt TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  ${createTasksTableSql("tasks")}

  CREATE TABLE IF NOT EXISTS task_completions (
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    occurrence_date TEXT NOT NULL,
    completed_at TEXT NOT NULL,
    PRIMARY KEY (task_id, occurrence_date)
  );

  CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT 'All Day',
    member_id TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

// Brings the tasks table up to date, whatever its age, while keeping every existing task:
// 1. Tables from before "monthly" repeats only allow the original repeat types. That limit is
//    a CHECK constraint baked into the table, which SQLite cannot alter in place, so the table
//    is rebuilt once and the "ends on / ends after" columns are added with it.
// 2. Tables that already have those columns may still lack the task note, which is simply added.
function migrateTasksIfNeeded(): void {
  const taskCols = db.prepare("PRAGMA table_info(tasks)").all() as Array<{ name: string }>;
  const hasColumn = (name: string) => taskCols.some((c) => c.name === name);

  if (hasColumn("recurrence_end_date")) {
    if (!hasColumn("note")) {
      db.exec("ALTER TABLE tasks ADD COLUMN note TEXT NOT NULL DEFAULT ''");
    }
    return;
  }

  db.exec("PRAGMA foreign_keys = OFF");
  db.exec("BEGIN");
  try {
    db.exec(createTasksTableSql("tasks_new"));
    db.exec(
      `INSERT INTO tasks_new (id, title, member_id, due_date, recurrence_type, recurrence_days, completed, completed_at, created_at)
       SELECT id, title, member_id, due_date, recurrence_type, recurrence_days, completed, completed_at, created_at
       FROM tasks`,
    );
    db.exec("DROP TABLE tasks");
    db.exec("ALTER TABLE tasks_new RENAME TO tasks");
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    db.exec("PRAGMA foreign_keys = ON");
    throw err;
  }
  db.exec("PRAGMA foreign_keys = ON");
}

migrateTasksIfNeeded();

function ensureSettingsRow(): void {
  const existing = db.prepare("SELECT id FROM settings WHERE id = 1").get();
  if (!existing) {
    db.prepare(
      `INSERT INTO settings (id, household_name, setup_completed, updated_at)
       VALUES (1, 'Family Board', 0, ?)`,
    ).run(new Date().toISOString());
  }
}

ensureSettingsRow();

export function getSettings(): HouseholdSettings {
  ensureSettingsRow();
  const row = db
    .prepare("SELECT household_name, setup_completed FROM settings WHERE id = 1")
    .get() as {
    household_name: string;
    setup_completed: number;
  };

  const parentCount = (
    db.prepare("SELECT COUNT(*) AS count FROM members WHERE role = 'Parent'").get() as {
      count: number;
    }
  ).count;

  return {
    householdName: row.household_name,
    setupCompleted: row.setup_completed === 1 && parentCount > 0,
  };
}

export function verifyParentPin(pin: string, parentId?: string): ActiveParent | null {
  const rows = parentId
    ? (db
        .prepare(
          "SELECT id, name, pin_hash, pin_salt FROM members WHERE id = ? AND role = 'Parent' AND pin_hash IS NOT NULL AND pin_salt IS NOT NULL",
        )
        .all(parentId) as Array<{
        id: string;
        name: string;
        pin_hash: string;
        pin_salt: string;
      }>)
    : (db
        .prepare(
          "SELECT id, name, pin_hash, pin_salt FROM members WHERE role = 'Parent' AND pin_hash IS NOT NULL AND pin_salt IS NOT NULL ORDER BY sort_order ASC, name ASC",
        )
        .all() as Array<{
        id: string;
        name: string;
        pin_hash: string;
        pin_salt: string;
      }>);

  for (const row of rows) {
    if (verifyPinRecord(pin, row.pin_hash, row.pin_salt)) {
      return { id: row.id, name: row.name };
    }
  }
  return null;
}

export function getMembers(): Member[] {
  const rows = db
    .prepare(
      "SELECT id, name, role, color_key, pin_hash, sort_order FROM members ORDER BY sort_order ASC, name ASC",
    )
    .all() as Array<{
    id: string;
    name: string;
    role: MemberRole;
    color_key: MemberColorKey;
    pin_hash: string | null;
    sort_order: number;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    role: r.role,
    colorKey: r.color_key,
    hasPin: Boolean(r.pin_hash),
    sortOrder: r.sort_order,
  }));
}

export function getTasks(): Task[] {
  const taskRows = db
    .prepare(
      `SELECT id, title, note, member_id, due_date, recurrence_type, recurrence_days, recurrence_end_date, recurrence_end_after, completed, completed_at, created_at
       FROM tasks ORDER BY due_date ASC, created_at ASC`,
    )
    .all() as Array<{
    id: string;
    title: string;
    note: string;
    member_id: string;
    due_date: string;
    recurrence_type: RecurrenceType;
    recurrence_days: string;
    recurrence_end_date: string | null;
    recurrence_end_after: number | null;
    completed: number;
    completed_at: string | null;
    created_at: string;
  }>;

  const completionRows = db
    .prepare("SELECT task_id, occurrence_date FROM task_completions ORDER BY occurrence_date ASC")
    .all() as Array<{ task_id: string; occurrence_date: string }>;

  const completionsByTask = new Map<string, string[]>();
  for (const row of completionRows) {
    const list = completionsByTask.get(row.task_id) ?? [];
    list.push(row.occurrence_date);
    completionsByTask.set(row.task_id, list);
  }

  return taskRows.map((r) => {
    let recurrenceDays: number[] = [];
    try {
      const parsed = JSON.parse(r.recurrence_days);
      if (Array.isArray(parsed)) {
        recurrenceDays = parsed.filter((n): n is number => typeof n === "number" && n >= 0 && n <= 6);
      }
    } catch {
      recurrenceDays = [];
    }
    return {
      id: r.id,
      title: r.title,
      note: r.note,
      memberId: r.member_id,
      dueDate: r.due_date,
      recurrenceType: r.recurrence_type,
      recurrenceDays,
      recurrenceEndDate: r.recurrence_end_date,
      recurrenceEndAfter: r.recurrence_end_after,
      completed: r.completed === 1,
      completedAt: r.completed_at,
      completedDates: completionsByTask.get(r.id) ?? [],
      createdAt: r.created_at,
    };
  });
}

export function getEvents(): CalendarEvent[] {
  const rows = db
    .prepare("SELECT id, title, date, time, member_id, note, created_at FROM events ORDER BY date ASC, time ASC")
    .all() as Array<{
    id: string;
    title: string;
    date: string;
    time: string;
    member_id: string;
    note: string;
    created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    date: r.date,
    time: r.time,
    memberId: r.member_id,
    note: r.note,
    createdAt: r.created_at,
  }));
}

export function getBoardSnapshot(): BoardSnapshot {
  return {
    settings: getSettings(),
    members: getMembers(),
    tasks: getTasks(),
    events: getEvents(),
  };
}
