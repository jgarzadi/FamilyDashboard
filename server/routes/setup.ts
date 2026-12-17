import crypto from "node:crypto";
import { Router } from "express";
import { MAX_PARENTS, VALID_COLOR_KEYS, type MemberColorKey } from "../../shared/types.js";
import { issueParentToken } from "../auth.js";
import { createPinRecord, db, getBoardSnapshot, getSettings } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const setupRouter = Router();

const PIN_RE = /^\d{4}$/;

setupRouter.post("/", (req, res) => {
  const currentSettings = getSettings();
  if (currentSettings.setupCompleted) {
    res.status(409).json({ error: "Household setup has already been completed." });
    return;
  }

  const householdName =
    typeof req.body?.householdName === "string" ? req.body.householdName.trim() : "";
  const boardSubtitle =
    typeof req.body?.boardSubtitle === "string" ? req.body.boardSubtitle.trim() : "";
  const rawParents = Array.isArray(req.body?.parents) ? req.body.parents : [];
  const rawChildren = Array.isArray(req.body?.children) ? req.body.children : [];

  if (!householdName || householdName.length > 60) {
    res.status(400).json({ error: "Household name is required (max 60 characters)." });
    return;
  }
  if (boardSubtitle.length > 60) {
    res.status(400).json({ error: "Board label must be 60 characters or fewer." });
    return;
  }
  if (rawParents.length < 1 || rawParents.length > MAX_PARENTS) {
    res.status(400).json({ error: `Please add 1 or ${MAX_PARENTS} parents.` });
    return;
  }

  const parents: Array<{ name: string; colorKey: MemberColorKey; pin: string }> = [];
  for (const item of rawParents) {
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    const pin = typeof item?.pin === "string" ? item.pin.trim() : "";
    const colorKey = (
      typeof item?.colorKey === "string" && VALID_COLOR_KEYS.has(item.colorKey)
        ? item.colorKey
        : "terracotta"
    ) as MemberColorKey;

    if (!name || name.length > 32) {
      res.status(400).json({ error: "Each parent needs a name (max 32 characters)." });
      return;
    }
    if (!PIN_RE.test(pin)) {
      res.status(400).json({ error: `PIN for ${name} must be exactly 4 digits.` });
      return;
    }
    parents.push({ name, colorKey, pin });
  }

  const children: Array<{ name: string; colorKey: MemberColorKey }> = [];
  for (const item of rawChildren) {
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    const colorKey = (
      typeof item?.colorKey === "string" && VALID_COLOR_KEYS.has(item.colorKey)
        ? item.colorKey
        : "forest"
    ) as MemberColorKey;

    if (!name || name.length > 32) {
      res.status(400).json({ error: "Each child needs a name (max 32 characters)." });
      return;
    }
    children.push({ name, colorKey });
  }

  const now = new Date().toISOString();
  let firstParent: { id: string; name: string } | null = null;

  db.exec("BEGIN");
  try {
    // Ensure a spotless start
    db.prepare("DELETE FROM task_completions").run();
    db.prepare("DELETE FROM tasks").run();
    db.prepare("DELETE FROM events").run();
    db.prepare("DELETE FROM members").run();

    const insertMember = db.prepare(
      `INSERT INTO members (id, name, role, color_key, pin_hash, pin_salt, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );

    let sortOrder = 0;
    for (const parent of parents) {
      const id = `m_${crypto.randomUUID().slice(0, 8)}`;
      const { hash, salt } = createPinRecord(parent.pin);
      insertMember.run(id, parent.name, "Parent", parent.colorKey, hash, salt, sortOrder++);
      if (!firstParent) {
        firstParent = { id, name: parent.name };
      }
    }

    for (const child of children) {
      const id = `m_${crypto.randomUUID().slice(0, 8)}`;
      insertMember.run(id, child.name, "Kid", child.colorKey, null, null, sortOrder++);
    }

    db.prepare(
      `UPDATE settings
       SET household_name = ?, board_subtitle = ?, setup_completed = 1, updated_at = ?
       WHERE id = 1`,
    ).run(householdName, boardSubtitle || "Kitchen Tablet", now);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const token = firstParent ? issueParentToken(firstParent) : null;
  broadcastBoardUpdate("setup_completed");
  res.status(201).json({
    board: getBoardSnapshot(),
    token,
    parent: firstParent,
  });
});
