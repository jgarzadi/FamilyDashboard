import type { Response } from "express";

const clients = new Set<Response>();

export function addSseClient(res: Response): void {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  clients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(": heartbeat\n\n");
    } catch {
      clearInterval(heartbeat);
      clients.delete(res);
    }
  }, 25000);

  res.on("close", () => {
    clearInterval(heartbeat);
    clients.delete(res);
  });
}

export function broadcastBoardUpdate(reason: string): void {
  const payload = JSON.stringify({ reason, timestamp: Date.now() });
  for (const res of clients) {
    try {
      res.write(`event: update\ndata: ${payload}\n\n`);
    } catch {
      clients.delete(res);
    }
  }
}
