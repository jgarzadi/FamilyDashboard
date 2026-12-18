import crypto from "node:crypto";
import { Router } from "express";
import {
  MAX_RECURRENCE_OCCURRENCES,
  normalizeNote,
  type RecurrenceType,
} from "../../shared/types.js";
import { requireParentAuth } from "../auth.js";
import { db, getBoardSnapshot } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const tasksRouter = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_RECURRENCE = new Set<RecurrenceType>(["none", "daily", "weekdays", "weekly", "monthly"]);

function normalizeRecurrenceDays(days: unknown, dueDate: string): number[] {
  if (Array.isArray(days)) {
    const clean = Array.from(
      new Set(days.filter((d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6)),
    ).sort((a, b) => a - b);
    if (clean.length > 0) return clean;
  }
  const [y, m, d] = dueDate.split("-").map(Number);
  return [new Date(y, m - 1, d).getDay()];
}

type RecurrenceEnd = { error: string } | { endDate: string | null; endAfter: number | null };

/**
 * Reads the "ends on a date" / "ends after N times" settings of a repeating task.
 * One-time tasks never keep an end setting.
 */
function parseRecurrenceEnd(
  body: { recurrenceEndDate?: unknown; recurrenceEndAfter?: unknown } | undefined,
  recurrenceType: RecurrenceType,
  dueDate: string,
): RecurrenceEnd {
  if (recurrenceType === "none") return { endDate: null, endAfter: null };

  const rawEndDate = body?.recurrenceEndDate;
  const rawEndAfter = body?.recurrenceEndAfter;
  const hasEndDate = rawEndDate !== null && rawEndDate !== undefined && rawEndDate !== "";
  const hasEndAfter = rawEndAfter !== null && rawEndAfter !== undefined;

  if (!hasEndDate && !hasEndAfter) return { endDate: null, endAfter: null };
  if (hasEndDate && hasEndAfter) {
    return { error: "Choose only one way to end the repetition: a date or a number of times." };
  }

  if (hasEndDate) {
    const endDate = typeof rawEndDate === "string" ? rawEndDate.trim() : "";
    if (!DATE_RE.test(endDate)) {
      return { error: "End date must be a valid date." };
    }
    if (endDate < dueDate) {
      return { error: "End date can't be before the start date." };
    }
    return { endDate, endAfter: null };
  }

  if (
    typeof rawEndAfter !== "number" ||
    !Number.isInteger(rawEndAfter) ||
    rawEndAfter < 1 ||
    rawEndAfter > MAX_RECURRENCE_OCCURRENCES
  ) {
    return {
      error: `Number of times must be a whole number between 1 and ${MAX_RECURRENCE_OCCURRENCES}.`,
    };
  }
  return { endDate: null, endAfter: rawEndAfter };
}

function localTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

tasksRouter.post("/", requireParentAuth, (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const memberId = typeof req.body?.memberId === "string" ? req.body.memberId.trim() : "";
  const dueDate = typeof req.body?.dueDate === "string" ? req.body.dueDate.trim() : "";
  const note = normalizeNote(req.body?.note);
  const recurrenceType = (
    typeof req.body?.recurrenceType === "string" && VALID_RECURRENCE.has(req.body.recurrenceType as RecurrenceType)
      ? req.body.recurrenceType
      : "none"
  ) as RecurrenceType;

  if (!title || !memberId || !DATE_RE.test(dueDate)) {
    res.status(400).json({ error: "Valid title, member, and due date are required." });
    return;
  }

  const memberExists = db.prepare("SELECT id FROM members WHERE id = ?").get(memberId);
  if (!memberExists) {
    res.status(400).json({ error: "Selected family member does not exist." });
    return;
  }

  const recurrenceDays =
    recurrenceType === "weekly" ? normalizeRecurrenceDays(req.body?.recurrenceDays, dueDate) : [];
  const recurrenceEnd = parseRecurrenceEnd(req.body, recurrenceType, dueDate);
  if ("error" in recurrenceEnd) {
    res.status(400).json({ error: recurrenceEnd.error });
    return;
  }

  const id = `t_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO tasks (id, title, note, member_id, due_date, recurrence_type, recurrence_days, recurrence_end_date, recurrence_end_after, completed, completed_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?)`,
  ).run(
    id,
    title,
    note,
    memberId,
    dueDate,
    recurrenceType,
    JSON.stringify(recurrenceDays),
    recurrenceEnd.endDate,
    recurrenceEnd.endAfter,
    now,
  );

  broadcastBoardUpdate("task_created");
  res.status(201).json({ id, board: getBoardSnapshot() });
});

tasksRouter.put("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const existing = db.prepare("SELECT id, recurrence_type FROM tasks WHERE id = ?").get(id) as
    | { id: string; recurrence_type: RecurrenceType }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: "Task not found." });
    return;
  }

  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const memberId = typeof req.body?.memberId === "string" ? req.body.memberId.trim() : "";
  const dueDate = typeof req.body?.dueDate === "string" ? req.body.dueDate.trim() : "";
  const note = normalizeNote(req.body?.note);
  const recurrenceType = (
    typeof req.body?.recurrenceType === "string" && VALID_RECURRENCE.has(req.body.recurrenceType as RecurrenceType)
      ? req.body.recurrenceType
      : "none"
  ) as RecurrenceType;

  if (!title || !memberId || !DATE_RE.test(dueDate)) {
    res.status(400).json({ error: "Valid title, member, and due date are required." });
    return;
  }

  const memberExists = db.prepare("SELECT id FROM members WHERE id = ?").get(memberId);
  if (!memberExists) {
    res.status(400).json({ error: "Selected family member does not exist." });
    return;
  }

  const recurrenceDays =
    recurrenceType === "weekly" ? normalizeRecurrenceDays(req.body?.recurrenceDays, dueDate) : [];
  const recurrenceEnd = parseRecurrenceEnd(req.body, recurrenceType, dueDate);
  if ("error" in recurrenceEnd) {
    res.status(400).json({ error: recurrenceEnd.error });
    return;
  }

  db.prepare(
    `UPDATE tasks
     SET title = ?, note = ?, member_id = ?, due_date = ?, recurrence_type = ?, recurrence_days = ?,
         recurrence_end_date = ?, recurrence_end_after = ?
     WHERE id = ?`,
  ).run(
    title,
    note,
    memberId,
    dueDate,
    recurrenceType,
    JSON.stringify(recurrenceDays),
    recurrenceEnd.endDate,
    recurrenceEnd.endAfter,
    id,
  );

  if (existing.recurrence_type !== "none" && recurrenceType === "none") {
    db.prepare("DELETE FROM task_completions WHERE task_id = ?").run(id);
  }

  broadcastBoardUpdate("task_updated");
  res.json({ board: getBoardSnapshot() });
});

tasksRouter.delete("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: "Task not found." });
    return;
  }
  broadcastBoardUpdate("task_deleted");
  res.json({ board: getBoardSnapshot() });
});

// Intentionally open without Parent PIN so any family member can check off chores
tasksRouter.post("/:id/toggle", (req, res) => {
  const id = String(req.params.id);
  const task = db
    .prepare("SELECT id, recurrence_type, completed FROM tasks WHERE id = ?")
    .get(id) as { id: string; recurrence_type: RecurrenceType; completed: number } | undefined;

  if (!task) {
    res.status(404).json({ error: "Task not found." });
    return;
  }

  const requestedDate =
    typeof req.body?.date === "string" && DATE_RE.test(req.body.date)
      ? req.body.date
      : localTodayStr();

  if (task.recurrence_type === "none") {
    const nextCompleted =
      typeof req.body?.completed === "boolean" ? (req.body.completed ? 1 : 0) : task.completed === 1 ? 0 : 1;
    const completedAt = nextCompleted === 1 ? localTodayStr() : null;
    db.prepare("UPDATE tasks SET completed = ?, completed_at = ? WHERE id = ?").run(
      nextCompleted,
      completedAt,
      id,
    );
  } else {
    const existingCompletion = db
      .prepare("SELECT occurrence_date FROM task_completions WHERE task_id = ? AND occurrence_date = ?")
      .get(id, requestedDate);

    const shouldComplete =
      typeof req.body?.completed === "boolean" ? req.body.completed : !existingCompletion;

    if (shouldComplete && !existingCompletion) {
      db.prepare(
        "INSERT INTO task_completions (task_id, occurrence_date, completed_at) VALUES (?, ?, ?)",
      ).run(id, requestedDate, new Date().toISOString());
    } else if (!shouldComplete && existingCompletion) {
      db.prepare("DELETE FROM task_completions WHERE task_id = ? AND occurrence_date = ?").run(
        id,
        requestedDate,
      );
    }
  }

  broadcastBoardUpdate("task_toggled");
  res.json({ board: getBoardSnapshot() });
});
