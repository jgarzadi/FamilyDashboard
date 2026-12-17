import crypto from "node:crypto";
import { Router } from "express";
import { MAX_PARENTS, VALID_COLOR_KEYS } from "../../shared/types.js";
import {
  requireParentAuth,
  revokeTokensForParent,
  updateSessionParentName,
} from "../auth.js";
import { createPinRecord, db, getBoardSnapshot } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const membersRouter = Router();

const PIN_RE = /^\d{4}$/;

function countParents(): number {
  const row = db.prepare("SELECT COUNT(*) AS count FROM members WHERE role = 'Parent'").get() as {
    count: number;
  };
  return row.count;
}

membersRouter.post("/", requireParentAuth, (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const role = req.body?.role === "Parent" || req.body?.role === "Kid" ? req.body.role : "Kid";
  const colorKey =
    typeof req.body?.colorKey === "string" && VALID_COLOR_KEYS.has(req.body.colorKey)
      ? req.body.colorKey
      : "terracotta";
  const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";

  if (!name || name.length > 32) {
    res.status(400).json({ error: "Member name is required (max 32 characters)." });
    return;
  }

  let pinHash: string | null = null;
  let pinSalt: string | null = null;

  if (role === "Parent") {
    if (countParents() >= MAX_PARENTS) {
      res.status(400).json({ error: `You can have up to ${MAX_PARENTS} parents on the board.` });
      return;
    }
    if (!PIN_RE.test(pin)) {
      res.status(400).json({ error: "Parents require a 4-digit PIN code." });
      return;
    }
    const record = createPinRecord(pin);
    pinHash = record.hash;
    pinSalt = record.salt;
  }

  const maxOrderRow = db.prepare("SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM members").get() as {
    maxOrder: number;
  };
  const id = `m_${crypto.randomUUID().slice(0, 8)}`;

  db.prepare(
    "INSERT INTO members (id, name, role, color_key, pin_hash, pin_salt, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)",
  ).run(id, name, role, colorKey, pinHash, pinSalt, maxOrderRow.maxOrder + 1);

  broadcastBoardUpdate("member_created");
  res.status(201).json({ id, board: getBoardSnapshot() });
});

membersRouter.put("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const existing = db
    .prepare("SELECT id, role, pin_hash, pin_salt, sort_order FROM members WHERE id = ?")
    .get(id) as
    | {
        id: string;
        role: "Parent" | "Kid";
        pin_hash: string | null;
        pin_salt: string | null;
        sort_order: number;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: "Member not found." });
    return;
  }

  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const role = req.body?.role === "Parent" || req.body?.role === "Kid" ? req.body.role : existing.role;
  const colorKey =
    typeof req.body?.colorKey === "string" && VALID_COLOR_KEYS.has(req.body.colorKey)
      ? req.body.colorKey
      : "terracotta";
  const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";
  const sortOrder =
    typeof req.body?.sortOrder === "number" && Number.isInteger(req.body.sortOrder)
      ? req.body.sortOrder
      : existing.sort_order;

  if (!name || name.length > 32) {
    res.status(400).json({ error: "Member name is required (max 32 characters)." });
    return;
  }

  let pinHash: string | null = existing.pin_hash;
  let pinSalt: string | null = existing.pin_salt;
  let shouldRevokeOtherTokens = false;

  if (existing.role === "Kid" && role === "Parent") {
    if (countParents() >= MAX_PARENTS) {
      res.status(400).json({ error: `You can have up to ${MAX_PARENTS} parents on the board.` });
      return;
    }
    if (!PIN_RE.test(pin)) {
      res.status(400).json({ error: "Setting a member as Parent requires a 4-digit PIN code." });
      return;
    }
    const record = createPinRecord(pin);
    pinHash = record.hash;
    pinSalt = record.salt;
  } else if (existing.role === "Parent" && role === "Kid") {
    if (countParents() <= 1) {
      res.status(400).json({ error: "Keep at least one parent on the board for admin access." });
      return;
    }
    pinHash = null;
    pinSalt = null;
    revokeTokensForParent(id);
  } else if (role === "Parent") {
    if (pin.length > 0) {
      if (!PIN_RE.test(pin)) {
        res.status(400).json({ error: "Parent PIN must be exactly 4 digits." });
        return;
      }
      const record = createPinRecord(pin);
      pinHash = record.hash;
      pinSalt = record.salt;
      shouldRevokeOtherTokens = true;
    } else if (!pinHash || !pinSalt) {
      res.status(400).json({ error: "Parents require a 4-digit PIN code." });
      return;
    }
  } else {
    pinHash = null;
    pinSalt = null;
  }

  db.prepare(
    "UPDATE members SET name = ?, role = ?, color_key = ?, pin_hash = ?, pin_salt = ?, sort_order = ? WHERE id = ?",
  ).run(name, role, colorKey, pinHash, pinSalt, sortOrder, id);

  if (role === "Parent") {
    updateSessionParentName(id, name);
    if (shouldRevokeOtherTokens) {
      revokeTokensForParent(id, req.header("X-Parent-Token"));
    }
  }

  broadcastBoardUpdate("member_updated");
  res.json({ board: getBoardSnapshot() });
});

membersRouter.delete("/:id", requireParentAuth, (req, res) => {
  const id = String(req.params.id);
  const existing = db.prepare("SELECT id, role FROM members WHERE id = ?").get(id) as
    | { id: string; role: "Parent" | "Kid" }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: "Member not found." });
    return;
  }

  if (existing.role === "Parent" && countParents() <= 1) {
    res.status(400).json({ error: "Keep at least one parent on the board for admin access." });
    return;
  }

  // Reassign member's calendar events to All Family so shared history isn't lost
  db.prepare("UPDATE events SET member_id = 'family' WHERE member_id = ?").run(id);
  db.prepare("DELETE FROM members WHERE id = ?").run(id);

  if (existing.role === "Parent") {
    revokeTokensForParent(id);
  }

  broadcastBoardUpdate("member_deleted");
  res.json({ board: getBoardSnapshot() });
});
