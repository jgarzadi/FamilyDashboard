import { Router } from "express";
import { requireParentAuth } from "../auth.js";
import { db, getBoardSnapshot } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const settingsRouter = Router();

settingsRouter.put("/", requireParentAuth, (req, res) => {
  const householdName =
    typeof req.body?.householdName === "string" ? req.body.householdName.trim() : "";
  const boardSubtitle =
    typeof req.body?.boardSubtitle === "string" ? req.body.boardSubtitle.trim() : "";

  if (!householdName || householdName.length > 60) {
    res.status(400).json({ error: "Household name is required (max 60 characters)." });
    return;
  }
  if (boardSubtitle.length > 60) {
    res.status(400).json({ error: "Board subtitle must be 60 characters or fewer." });
    return;
  }

  db.prepare(
    "UPDATE settings SET household_name = ?, board_subtitle = ?, updated_at = ? WHERE id = 1",
  ).run(householdName, boardSubtitle || "Kitchen Tablet", new Date().toISOString());

  broadcastBoardUpdate("settings_updated");
  res.json({ board: getBoardSnapshot() });
});
