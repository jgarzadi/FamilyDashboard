import crypto from "node:crypto";
import { Router } from "express";
import { requireParentAuth } from "../auth.js";
import { db, getBoardSnapshot } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const eventsRouter = Router();

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidEventMember(memberId: string): boolean {
  if (memberId === "family") return true;
  return Boolean(db.prepare("SELECT id FROM members WHERE id = ?").get(memberId));
}

eventsRouter.post("/", requireParentAuth, (req, res) => {
  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const date = typeof req.body?.date === "string" ? req.body.date.trim() : "";
  const time = typeof req.body?.time === "string" && req.body.time.trim() ? req.body.time.trim() : "All Day";
  const memberId = typeof req.body?.memberId === "string" ? req.body.memberId.trim() : "family";
  const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";

  if (!title || !DATE_RE.test(date)) {
    res.status(400).json({ error: "Event title and valid date are required." });
    return;
  }
  if (!isValidEventMember(memberId)) {
    res.status(400).json({ error: "Selected member does not exist." });
    return;
  }

  const id = `e_${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO events (id, title, date, time, member_id, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, title, date, time, memberId, note, now);

  broadcastBoardUpdate("event_created");
  res.status(201).json({ id, board: getBoardSnapshot() });
});

eventsRouter.put("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const existing = db.prepare("SELECT id FROM events WHERE id = ?").get(id);
  if (!existing) {
    res.status(404).json({ error: "Event not found." });
    return;
  }

  const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
  const date = typeof req.body?.date === "string" ? req.body.date.trim() : "";
  const time = typeof req.body?.time === "string" && req.body.time.trim() ? req.body.time.trim() : "All Day";
  const memberId = typeof req.body?.memberId === "string" ? req.body.memberId.trim() : "family";
  const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";

  if (!title || !DATE_RE.test(date)) {
    res.status(400).json({ error: "Event title and valid date are required." });
    return;
  }
  if (!isValidEventMember(memberId)) {
    res.status(400).json({ error: "Selected member does not exist." });
    return;
  }

  db.prepare(
    `UPDATE events
     SET title = ?, date = ?, time = ?, member_id = ?, note = ?
     WHERE id = ?`,
  ).run(title, date, time, memberId, note, id);

  broadcastBoardUpdate("event_updated");
  res.json({ board: getBoardSnapshot() });
});

eventsRouter.delete("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const result = db.prepare("DELETE FROM events WHERE id = ?").run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: "Event not found." });
    return;
  }
  broadcastBoardUpdate("event_deleted");
  res.json({ board: getBoardSnapshot() });
});
