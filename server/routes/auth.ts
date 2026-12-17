import { Router } from "express";
import { getParentSession, issueParentToken, revokeParentToken } from "../auth.js";
import { verifyParentPin } from "../db.js";

export const authRouter = Router();

authRouter.get("/status", (req, res) => {
  const parent = getParentSession(req.header("X-Parent-Token"));
  res.json({ unlocked: Boolean(parent), parent });
});

authRouter.post("/unlock", (req, res) => {
  const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";
  const parentId =
    typeof req.body?.parentId === "string" && req.body.parentId.trim()
      ? req.body.parentId.trim()
      : undefined;

  if (!pin) {
    res.status(400).json({ error: "PIN is required." });
    return;
  }

  const matchedParent = verifyParentPin(pin, parentId);
  if (!matchedParent) {
    res.status(403).json({ error: "Incorrect PIN." });
    return;
  }

  const token = issueParentToken(matchedParent);
  res.json({ token, unlocked: true, parent: matchedParent });
});

authRouter.post("/lock", (req, res) => {
  revokeParentToken(req.header("X-Parent-Token"));
  res.json({ unlocked: false, parent: null });
});
