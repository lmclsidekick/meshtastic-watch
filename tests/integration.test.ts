// End to end without a radio: fake node over TCP -> real Meshtastic library -> RadioLink -> MeshState -> MeshDb.
import { afterEach, describe, expect, it } from "vitest";
import { TransportNode } from "@meshtastic/transport-node";
import { RadioLink, type LinkStatus } from "../src/device.js";
import { MeshState } from "../src/state.js";
import { MeshDb } from "../src/db.js";
import { AlertMonitor } from "../src/alerts.js";
import { FakeNode } from "./helpers/fake-node.js";

const until = async (cond: () => boolean, ms = 3000) => {
  const end = Date.now() + ms;
  while (!cond()) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 20)); }
};

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => { await cleanup?.(); cleanup = undefined; });

async function setup(opts: ConstructorParameters<typeof FakeNode>[0] = {}) {
  const node = new FakeNode(opts);
  const port = await node.listen();
  const db = new MeshDb(":memory:");
  const out: any[] = [];
  let link: RadioLink;
  const state = new MeshState((m) => out.push(m), () => link.device, () => Date.now(), db);
  link = new RadioLink(() => TransportNode.create("127.0.0.1", port), "test", { baseDelayMs: 50, heartbeatMs: 60_000 });
  link.on("device", (d) => state.attach(d));
  link.on("lost", () => state.detach());
  link.start();
  await until(() => (link.status as LinkStatus).state === "connected");
  cleanup = async () => { await link.stop(); await node.close(); db.close(); };
  return { node, db, out, state, link: link! };
}

describe("end to end with a fake node", () => {
  it("learns this radio's node number", async () => {
    const { state, node, db } = await setup();
    await until(() => state.myNode === node.nodeNum);
    expect(db.myNode).toBe(node.nodeNum);
  });

  it("decodes a real NEIGHBORINFO packet into a stored neighbor report", async () => {
    const { node, state, db, out } = await setup();
    const A = 0x222222aa, B = 0x333333bb, C = 0xf0f0f0f0;
    node.sendNeighborInfo(A, [{ num: B, snr: 6.25 }, { num: C, snr: -3.5 }], 7200);
    await until(() => state.neighbors.has(A));

    expect(state.neighbors.get(A)).toMatchObject({ interval: 7200, neighbors: [{ num: B, snr: 6.25 }, { num: C, snr: -3.5 }] });
    expect(state.isNeighbor(C, A)).toBe(true);
    expect(db.neighborReports()).toEqual([expect.objectContaining({ reporter: A, neighbors: [{ num: B, snr: 6.25 }, { num: C, snr: -3.5 }] })]);
    expect(out.find((m) => m.type === "neighbors")).toMatchObject({ reporter: A });
    // the packet itself is also recorded as traffic
    await until(() => db.stats().packets > 0);
    expect(db.recentPackets(5).at(-1)).toMatchObject({ from: A, port: "NEIGHBORINFO_APP", hops: 0 });
  });

  it("names channels from the radio's real channel and LoRa config packets", async () => {
    const { state, out } = await setup({ preset: 4, channels: [
      { index: 0, role: 1 },                       // primary, unnamed -> preset name
      { index: 1, name: "Family", role: 2 },
      { index: 2, role: 2 },                       // secondary, unnamed
      { index: 3, name: "Old", role: 0 },          // disabled: not shown
    ] });
    await until(() => state.channels().length === 3);
    expect(state.channels()).toEqual([
      { index: 0, role: "primary", named: false, name: "MediumFast" },
      { index: 1, role: "secondary", named: true, name: "Family" },
      { index: 2, role: "secondary", named: false, name: "Channel 2" },
    ]);
    expect(out.filter((m) => m.type === "channels").at(-1).channels).toHaveLength(3);
  });

  it("raises an alert for a real direct message from a favorite, but not for broadcasts or non-favorites", async () => {
    const { node, state, db, out, link } = await setup();
    await until(() => state.myNode === node.nodeNum);
    const FAV = 0x222222aa, OTHER = 0x333333bb;
    state.touch(FAV, { name: "Ridge", fav: true });   // (before the monitor exists: these are not "new node" alerts here)
    state.touch(OTHER, { name: "Valley" });
    state.alerts = new AlertMonitor({
      emit: (m) => out.push(m), now: () => Date.now(), db, myNode: () => state.myNode,
      nodes: () => state.nodes.values(), node: (n) => state.nodes.get(n),
      listeningSince: () => (link.status.state === "connected" ? link.status.since : undefined),
    });

    node.sendText(FAV, 0xffffffff, "to everyone");   // broadcast: no alert
    node.sendText(OTHER, node.nodeNum, "hello?");    // DM, not a favorite: no alert
    node.sendText(FAV, node.nodeNum, "meet at 6 ✓"); // DM from a favorite: alert
    await until(() => db.recentMessages().length === 3);
    await until(() => out.some((m) => m.type === "alert"));

    const raised = out.filter((m) => m.type === "alert").map((m) => m.alert);
    expect(raised).toEqual([expect.objectContaining({ num: FAV, kind: "message", text: "Message from Ridge: meet at 6 ✓" })]);
    expect(db.unseenAlerts().map((a) => a.kind)).toEqual(["message"]);
  });

  it("refreshes the node list from the radio mid-session and clears stale nodes, staying connected", async () => {
    const ME = 0x1234abcd, A = 0x222222aa, B = 0x333333bb, s = Math.floor(Date.now() / 1000), DAY = 86_400;
    const { node, state, link, out, db } = await setup({ nodes: [
      { num: ME, longName: "Base", shortName: "BS", lastHeard: s },
      { num: A, longName: "Alpha", shortName: "AL", lastHeard: s - 60 },
      { num: B, longName: "Bravo", shortName: "BR", lastHeard: s - 9 * DAY },
    ] });
    await until(() => state.nodes.size === 3);
    expect(state.nodes.get(B)!.lastHeard).toBe((s - 9 * DAY) * 1000);

    node.opts.nodes!.push({ num: 0x444444cc, longName: "Charlie", shortName: "CH", lastHeard: s });
    state.refreshNodes(true);
    await until(() => out.some((m) => m.type === "nodesRefresh" && m.state === "done"));
    expect(node.configRequests).toBe(2);
    expect(out.find((m) => m.type === "nodesRefresh" && m.state === "done")).toMatchObject({ nodes: 3, added: 1, removed: 1 });
    expect([...state.nodes.keys()].sort()).toEqual([ME, A, 0x444444cc].sort());
    expect(db.loadNodes().map((n) => n.num)).not.toContain(B);
    expect(link.status.state).toBe("connected");
  });

  it("asks one node for fresh details over the mesh and takes its answer", async () => {
    const ME = 0x1234abcd, A = 0x222222aa;
    const { node, state, out } = await setup({ nodes: [{ num: ME, longName: "Base", shortName: "BS", lastHeard: Math.floor(Date.now() / 1000) }] });
    await until(() => state.nodes.has(ME));
    state.refreshNode(A);
    await until(() => node.packets.length >= 3);
    expect(node.packets.map((p) => [p.to, p.portnum]).sort()).toEqual([[A, 3], [A, 4], [A, 67]]); // position, nodeinfo, telemetry
    node.sendUser(A, ME, "Alpha Renamed", "AR");
    await until(() => out.some((m) => m.type === "nodeRefresh" && m.state === "ok"));
    expect(state.nodes.get(A)).toMatchObject({ name: "Alpha Renamed", short: "AR" });
  });
});
