import { describe, expect, it } from "vitest";
import { parseTeamData, parseTeamTel } from "../src/team.js";
import { teamAlert, teamPosition, teamTel } from "./helpers/team-wire.js";

const NUM = 0x2c3d4e5f;

describe("team beacons and alerts", () => {
  it("reads a position beacon with everything in it", () => {
    // flags: fix from the radio 0x04, SOS 0x08, reach block 0x40 and beacon number 0x80 (read past, not used)
    const b = teamPosition({ num: NUM, callsign: "Echo-2", lat: 47.6062, lon: -122.3321, alt: 120, speed: 3, heading: 90, battery: 76,
      role: 2, color: 10, status: 3, flags: 0x04 | 0x08 | 0x40 | 0x80, tail: [0x12, 0x34, 1, 0xab, 0xcd, 0x00, 0x07] });
    expect(parseTeamData(b)).toEqual({
      kind: "position", num: NUM, callsign: "Echo-2", lat: 47.6062, lon: -122.3321, alt: 120, speed: 3, heading: 90, accuracy: 5,
      battery: 76, role: "Medic", color: "#009688", status: "Need help", sos: true, fromRadio: true,
    });
  });

  it("reads a member with no position, an added role, and an unknown battery", () => {
    const none = parseTeamData(teamPosition({ num: NUM, callsign: "Base", role: 0 }));
    expect(none).toMatchObject({ kind: "position", callsign: "Base", role: "Team member", color: "#00bcd4", sos: false });
    expect(none).not.toHaveProperty("lat");
    expect(none).not.toHaveProperty("battery");
    // role 15 and flag 0x20: the role id follows the callsign
    expect(parseTeamData(teamPosition({ num: NUM, callsign: "K9", lat: 1, lon: 2, role: 15, flags: 0x20, tail: [12] }))).toMatchObject({ role: "Team role 12" });
  });

  it("refuses a beacon that is cut short or out of range", () => {
    const b = teamPosition({ num: NUM, callsign: "Echo-2", lat: 47, lon: -122 });
    expect(parseTeamData(b.subarray(0, 22))).toBeNull();
    expect(parseTeamData(b.subarray(0, b.length - 2))).toBeNull();           // the callsign runs past the end
    expect(parseTeamData(teamPosition({ num: NUM, callsign: "x", lat: 91, lon: 0 }))).toBeNull();
    expect(parseTeamData(Uint8Array.of(0x4d, 1, 2, 3, 4))).toBeNull();      // a marker: not read (yet)
    expect(parseTeamData(new Uint8Array())).toBeNull();
  });

  it("reads an alert and its cancel", () => {
    expect(parseTeamData(teamAlert({ num: NUM, id: 7, active: true, type: 0, lat: 47.5, lon: -122.25, callsign: "Echo-2", note: "fell, ankle", nonce: 3 })))
      .toEqual({ kind: "alert", num: NUM, id: 7, active: true, type: "SOS / 911", lat: 47.5, lon: -122.25, callsign: "Echo-2", note: "fell, ankle" });
    expect(parseTeamData(teamAlert({ num: NUM, id: 7, active: false, type: 1, callsign: "Echo-2" })))
      .toEqual({ kind: "alert", num: NUM, id: 7, active: false, type: "In contact", callsign: "Echo-2", note: "" });
    expect(parseTeamData(teamAlert({ num: NUM, id: 7, active: true, callsign: "Echo-2" }).subarray(0, 17))).toBeNull();
  });
});

describe("text team beacons", () => {
  it("reads #TEL: with the radio's battery, and #T:", () => {
    expect(parseTeamTel(teamTel(47.6, -122.3, 202, 0xff))).toEqual({ lat: 47.6, lon: -122.3, batteryMv: 3950, fromRadio: true });
    expect(parseTeamTel(teamTel(47.6, -122.3))).toEqual({ lat: 47.6, lon: -122.3, fromRadio: false });  // battery unknown
    expect(parseTeamTel(teamTel(47.6, -122.3).replace("#TEL:", "#T:"))).toMatchObject({ lat: 47.6, lon: -122.3 });
    expect(parseTeamTel("#TEL:abc")).toBeNull();                              // too short
    expect(parseTeamTel("hello there")).toBeNull();
    expect(parseTeamTel(teamTel(95, 0))).toBeNull();
  });
});
