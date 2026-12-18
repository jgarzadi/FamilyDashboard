import { Router } from "express";
import { requireParentAuth } from "../auth.js";
import { db, getBoardSnapshot } from "../db.js";
import { broadcastBoardUpdate } from "../sse.js";

export const settingsRouter = Router();

settingsRouter.put("/", requireParentAuth, (req, res) => {
  const householdName =
    typeof req.body?.householdName === "string" ? req.body.householdName.trim() : "";

  if (!householdName || householdName.length > 60) {
    res.status(400).json({ error: "Household name is required (max 60 characters)." });
    return;
  }

  db.prepare(
    "UPDATE settings SET household_name = ?, updated_at = ? WHERE id = 1",
  ).run(householdName, new Date().toISOString());

  broadcastBoardUpdate("settings_updated");
  res.json({ board: getBoardSnapshot() });
});
