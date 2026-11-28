// App settings that are not about one radio: the recent radios list (data/app.json).
import { readFileSync, writeFileSync, mkdirSync, renameSync } from "node:fs";
import { dirname } from "node:path";
import { connKey, validConnection, type Connection } from "./connections.js";

export interface RecentRadio extends Connection {
  /** The radio's node number once known: its history lives in radios/<hex>.db */
  nodeNum?: number;
  name?: string;
  lastUsed: number;
}
const MAX_RECENT = 10;

export class AppConfig {
  private recentList: RecentRadio[] = [];

  constructor(private path: string, private now = () => Date.now()) {
    try {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      for (const r of raw.recent ?? []) {
        try { this.recentList.push({ ...validConnection(r), nodeNum: r.nodeNum >>> 0 || undefined, name: r.name || undefined, lastUsed: Number(r.lastUsed) || 0 }); }
        catch { /* skip a damaged entry */ }
      }
    } catch { /* first run, or unreadable: start empty */ }
  }

  /** Most recently used first. */
  recent(): RecentRadio[] { return [...this.recentList].sort((a, b) => b.lastUsed - a.lastUsed); }
  last(): Connection | undefined { const r = this.recent()[0]; return r && { mode: r.mode, target: r.target }; }
  find(c: Connection) { return this.recentList.find((r) => connKey(r) === connKey(c)); }
  /** The node number last seen on this connection (to open its history before it reconnects). */
  nodeFor(c: Connection) { return this.find(c)?.nodeNum; }

  /** Record that this connection was used (and, once known, which radio answered). */
  remember(c: Connection, info: { nodeNum?: number; name?: string } = {}) {
    let r = this.find(c);
    if (!r) { r = { mode: c.mode, target: c.target, lastUsed: 0 }; this.recentList.push(r); }
    r.lastUsed = this.now();
    if (info.nodeNum != null) r.nodeNum = info.nodeNum >>> 0;
    if (info.name) r.name = info.name;
    this.recentList = this.recent().slice(0, MAX_RECENT);
    this.save();
  }

  forget(c: Connection) { this.recentList = this.recentList.filter((r) => connKey(r) !== connKey(c)); this.save(); }

  private save() {
    mkdirSync(dirname(this.path), { recursive: true });
    const tmp = this.path + ".tmp";
    writeFileSync(tmp, JSON.stringify({ recent: this.recent() }, null, 2));
    renameSync(tmp, this.path); // atomic replace: a crash never leaves half a file
  }
}
