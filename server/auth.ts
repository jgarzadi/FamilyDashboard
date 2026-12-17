import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { ActiveParent } from "../shared/types.js";

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours max server-side TTL

interface ParentSession {
  parentId: string;
  parentName: string;
  expiresAt: number;
}

const activeSessions = new Map<string, ParentSession>();

export function issueParentToken(parent: ActiveParent): string {
  const token = crypto.randomBytes(24).toString("hex");
  activeSessions.set(token, {
    parentId: parent.id,
    parentName: parent.name,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

export function revokeParentToken(token: string | undefined): void {
  if (token) activeSessions.delete(token);
}

export function revokeTokensForParent(parentId: string, exceptToken?: string): void {
  for (const [token, session] of activeSessions.entries()) {
    if (session.parentId === parentId && token !== exceptToken) {
      activeSessions.delete(token);
    }
  }
}

export function updateSessionParentName(parentId: string, parentName: string): void {
  for (const session of activeSessions.values()) {
    if (session.parentId === parentId) {
      session.parentName = parentName;
    }
  }
}

export function getParentSession(token: string | undefined): ActiveParent | null {
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { id: session.parentId, name: session.parentName };
}

export function requireParentAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.header("X-Parent-Token");
  if (!getParentSession(token)) {
    res.status(401).json({ error: "Parent Mode must be unlocked for this action." });
    return;
  }
  next();
}
