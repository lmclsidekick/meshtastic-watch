import { describe, expect, it } from "vitest";
import { codedMessage } from "../src/msg-label.js";

describe("coded chat messages", () => {
  it("labels voice clips, push-to-talk, photos and videos, keeping the caption", () => {
    expect(codedMessage("VE3:1ps9wxb:0:5:5")).toEqual({ kind: "voice", label: "🎤 Voice message" });
    expect(codedMessage("VE3:1ps9wxb:0:5:5 on my way")).toEqual({ kind: "voice", label: "🎤 Voice message: on my way" });
    expect(codedMessage("VE3:1ps9wxb:0:5:5 PTT")).toEqual({ kind: "talk", label: "🎤 Push-to-talk" });
    expect(codedMessage("VM1:1ps9wxb:w:5:5 VOICE")).toEqual({ kind: "voice", label: "🎤 Voice message" });
    expect(codedMessage("VI1:11um4ka:14:h:3p IMAGE Where I want to camp")).toEqual({ kind: "photo", label: "📷 Photo: Where I want to camp" });
    expect(codedMessage("VV1:1ps9wxb:15:6v:a VIDEO")).toEqual({ kind: "video", label: "🎬 Video" });
    expect(codedMessage("im4:Zx8#qP}a")).toEqual({ kind: "photo", label: "✏️ Drawing" });
    expect(codedMessage("g:3o7TKSjRrfIPjeiVyM")).toEqual({ kind: "gif", label: "GIF" });
  });

  it("labels map markers and waypoints with where they are", () => {
    expect(codedMessage("m:47.6062,-122.3321|Rally point|")).toEqual({ kind: "marker", label: "📍 Map marker: Rally point", lat: 47.6062, lon: -122.3321 });
    expect(codedMessage("#WAY:ab12|Camp|47.5|-122.1|by the lake|CAMP|")).toEqual({ kind: "waypoint", label: "📍 Waypoint: Camp", lat: 47.5, lon: -122.1 });
    expect(codedMessage("#WAY:Water|47.5|-122.1|spring|WATER")).toEqual({ kind: "waypoint", label: "📍 Waypoint: Water", lat: 47.5, lon: -122.1 });
    expect(codedMessage("m:95,10|off the map|")).toBeUndefined();
  });

  it("marks team beacons and app requests as not chat", () => {
    for (const t of ["#TEL:HGr2AbmKcwDsZA", "#T:HGr2AbmKcwDsZAA", "#CAP:1:0f", "#CAP:2:0f:a1b2c3d4e5f6:-:Bob", "#CAP:R:-:Base", "#WRC:ab12|47.5,-122.1~47.6,-122.2|2/3", "VR3:1ps9wxb:3:a1b2c3d4e5f6"])
      expect(codedMessage(t)).toEqual({ kind: "beacon" });
  });

  it("leaves ordinary text alone, even when it looks a bit like code", () => {
    for (const t of ["hello", "VE3: is my callsign prefix", "VE3:a:b:c", "#T: hi all", "#TEL: 555 1234", "g: whatever", "m:here|there|", "#WAY:somewhere", "im4:"])
      expect(codedMessage(t)).toBeUndefined();
  });
});
