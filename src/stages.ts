// How long each stage of connecting to a radio took, for the log.

export const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Named stages, timed one after another; a stage still running when the text is read counts up to now. */
export class Stages {
  private done: { name: string; ms: number; note?: string; failed?: boolean }[] = [];
  private current?: { name: string; start: number };
  constructor(private now: () => number = Date.now) {}

  /** @param detail a note on the result, e.g. how many were read: "contacts 6.2s (312)" */
  async run<T>(name: string, fn: () => Promise<T> | T, detail?: (v: T) => string): Promise<T> {
    const start = this.now();
    this.current = { name, start };
    try {
      const v = await fn();
      this.done.push({ name, ms: this.now() - start, note: detail?.(v) });
      return v;
    } catch (e) {
      this.done.push({ name, ms: this.now() - start, failed: true });
      throw e;
    } finally {
      if (this.current?.start === start && this.current.name === name) this.current = undefined;
    }
  }

  /** E.g. "search 4.1s, connect 1.2s, handshake 0.3s (failed)"; a stage still running ends "(no answer yet)". */
  text() {
    const parts = this.done.map((s) => `${s.name} ${secs(s.ms)}${s.note ? ` (${s.note})` : ""}${s.failed ? " (failed)" : ""}`);
    if (this.current) parts.push(`${this.current.name} ${secs(this.now() - this.current.start)} (no answer yet)`);
    return parts.join(", ");
  }
}
