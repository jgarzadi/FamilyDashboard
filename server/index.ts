import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import { dbPath, getBoardSnapshot } from "./db.js";
import { authRouter } from "./routes/auth.js";
import { eventsRouter } from "./routes/events.js";
import { membersRouter } from "./routes/members.js";
import { settingsRouter } from "./routes/settings.js";
import { setupRouter } from "./routes/setup.js";
import { tasksRouter } from "./routes/tasks.js";
import { addSseClient } from "./sse.js";

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", database: path.basename(dbPath) });
});

app.get("/api/board", (_req, res) => {
  res.json(getBoardSnapshot());
});

app.get("/api/stream", (_req, res) => {
  addSseClient(res);
});

app.use("/api/setup", setupRouter);
app.use("/api/auth", authRouter);
app.use("/api/tasks", tasksRouter);
app.use("/api/events", eventsRouter);
app.use("/api/members", membersRouter);
app.use("/api/settings", settingsRouter);

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), "dist");
if (fs.existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  app.get("/{*splat}", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, "index.html"));
  });
}

function getLocalLanUrls(port: number): string[] {
  const urls: string[] = [];
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        urls.push(`http://${info.address}:${port}`);
      }
    }
  }
  return urls;
}

app.listen(PORT, HOST, () => {
  console.log(`Hearthboard server running on http://localhost:${PORT}`);
  const lanUrls = getLocalLanUrls(PORT);
  if (lanUrls.length > 0) {
    console.log(`Home network access: ${lanUrls.join(", ")}`);
  }
  console.log(`SQLite database: ${dbPath}`);
});
