// App settings that are not about one radio: the recent radios list and the GIPHY API key (data/app.json).
import { readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from "node:fs";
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
  private gifKey: string | undefined;

  constructor(private path: string, private now = () => Date.now()) {
    try {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      for (const r of raw.recent ?? []) {
        try { this.recentList.push({ ...validConnection(r), nodeNum: r.nodeNum >>> 0 || undefined, name: r.name || undefined, lastUsed: Number(r.lastUsed) || 0 }); }
        catch { /* skip a damaged entry */ }
      }
      if (typeof raw.giphyKey === "string" && raw.giphyKey) this.gifKey = raw.giphyKey;
    } catch { /* first run, or unreadable: start empty */ }
  }

  /** Most recently used first. */
  recent(): RecentRadio[] { return [...this.recentList].sort((a, b) => b.lastUsed - a.lastUsed); }
  last(): Connection | undefined { const r = this.recent()[0]; return r && validConnection(r); }
  find(c: Connection) { return this.recentList.find((r) => connKey(r) === connKey(c)); }
  /** The node number last seen on this connection (to open its history before it reconnects). */
  nodeFor(c: Connection) { return this.find(c)?.nodeNum; }

  /** Record that this connection was used (and, once known, which radio answered). */
  remember(c: Connection, info: { nodeNum?: number; name?: string } = {}) {
    let r = this.find(c);
    if (!r) { r = { ...validConnection(c), lastUsed: 0 }; this.recentList.push(r); }
    r.lastUsed = this.now();
    if (info.nodeNum != null) r.nodeNum = info.nodeNum >>> 0;
    if (info.name) r.name = info.name;
    this.recentList = this.recent().slice(0, MAX_RECENT);
    this.save();
  }

  /** The GIPHY API key set on the page, for GIF search (gifs.ts). */
  giphyKey() { return this.gifKey; }
  setGiphyKey(key: string | undefined) { this.gifKey = key || undefined; this.save(); }

  forget(c: Connection) { this.recentList = this.recentList.filter((r) => connKey(r) !== connKey(c)); this.save(); }

  /** Write the list. Never throws: failing to remember a radio mustn't stop it connecting. */
  private save() {
    const data = JSON.stringify({ recent: this.recent(), ...(this.gifKey ? { giphyKey: this.gifKey } : {}) }, null, 2);
    try {
      mkdirSync(dirname(this.path), { recursive: true });
      const tmp = this.path + ".tmp";
      writeFileSync(tmp, data);
      replaceFile(tmp, this.path, data);
    } catch (e) {
      console.warn(`[config] couldn't save the recent radios list (${this.path}): ${(e as Error).message}`);
    }
  }
}

/** File errors that mean "busy right now" on Windows: another program (OneDrive, antivirus, an editor) has it open. */
const BUSY = new Set(["EPERM", "EACCES", "EBUSY"]);
const pause = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/**
 * Replace `path` with `tmp` (atomic: a crash never leaves half a file). On Windows the rename fails while another
 * program has the file open, e.g. OneDrive syncing it: try again a few times, then write the file in place.
 */
export function replaceFile(tmp: string, path: string, data: string, tries = 5, rename = renameSync) {
  for (let i = 0; ; i++) {
    try { rename(tmp, path); return; }
    catch (e) {
      if (!BUSY.has((e as NodeJS.ErrnoException).code ?? "")) throw e;
      if (i + 1 >= tries) break;
      pause(40 * (i + 1));
    }
  }
  writeFileSync(path, data);
  try { rmSync(tmp, { force: true }); } catch { /* left behind: overwritten next time */ }
}
