// Web page + WebSocket. Starts immediately, independent of the radio connection.
import express from "express";
import { createServer } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import type { MeshState } from "./state.js";
import { routingError } from "./state.js";
import type { LinkStatus } from "./device.js";

export interface Web {
  broadcast: (msg: unknown) => void;
  listen: () => Promise<void>;
  close: () => Promise<void>;
}

export function createWeb(opts: { port: number; state: () => MeshState; link: () => LinkStatus; history?: () => unknown }): Web {
  const app = express();
  app.use(express.static("public"));
  app.get("/api/status", (_req, res) => res.json({ link: opts.link(), nodes: opts.state().nodes.size, history: opts.history?.() }));
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  const broadcast = (msg: unknown) => {
    const s = JSON.stringify(msg);
    wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.send(s));
  };

  wss.on("connection", (ws) => {
    const reply = (msg: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(msg));
    reply({ type: "snapshot", ...opts.state().snapshot(), link: opts.link() });
    ws.on("message", async (raw) => {
      let m: any;
      try { m = JSON.parse(raw.toString()); } catch { return; }
      const state = opts.state();
      try {
        if (m.type === "send" && typeof m.text === "string" && m.text) {
          await state.sendText(m.text, Number.isInteger(m.to) ? m.to >>> 0 : undefined, m.channel ?? 0);
        } else if (m.type === "ping" && Number.isInteger(m.num)) {
          state.ping(m.num >>> 0);
        } else if (m.type === "favorite" && Number.isInteger(m.num)) {
          await state.setFavorite(m.num >>> 0, !!m.fav);
        }
      } catch (e) {
        const what = m.type === "favorite" ? "Could not update favorite" : m.type === "send" ? "Message not sent" : "Request failed";
        reply({ type: "error", text: `${what}: ${routingError(e)}` });
        if (m.type === "favorite") { const n = state.nodes.get(m.num >>> 0); if (n) reply({ type: "node", node: n }); } // undo optimistic star
      }
    });
  });

  return {
    broadcast,
    listen: () => new Promise((resolve, reject) => {
      server.once("error", (e: NodeJS.ErrnoException) => {
        if (e.code === "EADDRINUSE") {
          reject(new Error(
            `Port ${opts.port} is already in use, probably by another copy of this server.\n` +
            `  • If you paused it with Ctrl+Z, go to that terminal, type "fg", then press Ctrl+C.\n` +
            `  • Or run this copy on another port: PORT=${opts.port + 1} npm start -- ...`));
        } else reject(e);
      });
      server.listen(opts.port, () => resolve());
    }),
    close: () => new Promise((resolve) => { wss.clients.forEach((c) => c.terminate()); server.close(() => resolve()); }),
  };
}
