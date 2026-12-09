import { describe, expect, it } from "vitest";
import { Stages, secs } from "../src/stages.js";

describe("Stages", () => {
  it("times stages one after another, with notes, failures and the one still running", async () => {
    let t = 0;
    const st = new Stages(() => t);
    await st.run("search", () => { t += 4100; });
    await st.run("contacts", async () => { t += 6200; return 312; }, (n) => `${n}`);
    await expect(st.run("handshake", () => { t += 300; throw new Error("no"); })).rejects.toThrow("no");
    expect(st.text()).toBe("search 4.1s, contacts 6.2s (312), handshake 0.3s (failed)");
    let finish!: () => void;
    const running = st.run("battery", () => new Promise<void>((r) => { finish = r; }));
    t += 15_000;
    expect(st.text()).toBe("search 4.1s, contacts 6.2s (312), handshake 0.3s (failed), battery 15.0s (no answer yet)");
    finish(); await running;
    expect(st.text()).toMatch(/battery 15\.0s$/);
  });

  it("formats seconds to a tenth", () => {
    expect(secs(0)).toBe("0.0s");
    expect(secs(1234)).toBe("1.2s");
  });
});
