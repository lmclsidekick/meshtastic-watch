import { describe, it, expect } from "vitest";
import { mediaAnnouncement, mediaPiece, joinPieces, mediaRequest, MEDIA_DATA_TYPE, MEDIA_REQUEST_MAX } from "../src/media.js";

describe("media announcements", () => {
  it("reads photos, videos and voice clips, with their session id and piece count", () => {
    expect(MEDIA_DATA_TYPE).toBe(0x5643);
    const sid = 0x1a2b3c4d, b36 = sid.toString(36);
    expect(mediaAnnouncement(`VI1:${b36}:14:h:3p IMAGE the trailhead`)).toEqual({ kind: "photo", sid: "1a2b3c4d", pieces: 17, aspect: 1.33 });
    expect(mediaAnnouncement(`VV1:${b36}:15:6v:a VIDEO`)).toEqual({ kind: "video", sid: "1a2b3c4d", pieces: 247, seconds: 10 });
    expect(mediaAnnouncement("VE3:1ps9wxb:1:5:5")).toMatchObject({ kind: "voice", pieces: 5, seconds: 5 });
    expect(mediaAnnouncement("VM1:1ps9wxb:w:5:5 VOICE")).toMatchObject({ kind: "voice" });
    expect(mediaAnnouncement("VI1:a:14:1:0")).toEqual({ kind: "photo", sid: "0000000a", pieces: 1 });  // no aspect given
  });

  it("refuses anything that isn't one", () => {
    for (const t of ["hello", "VI1:abc:14:5", "VI1:abc:15:5:3p", "VV1:abc:14:5:3", "VE3:abc:9:5:5", "VI1:abc:14:0:3p",
      "VI1:abc:14:74:3p", "VI1:zzzzzzzz:14:5:3p", "VI1:1z141z4:14:5:3p", "VE3:abc:1:5:zz", "VI1:ABC:14:5:3p"])
      expect(mediaAnnouncement(t), t).toBeNull();
  });
});

describe("media pieces", () => {
  const head = (magic: number, index: number) => [magic, 0x1a, 0x2b, 0x3c, 0x4d, index];
  it("reads plain, salted and marked pieces, leaving off the extra byte (a marked one's count of pieces to come kept)", () => {
    expect(mediaPiece(Uint8Array.from([...head(0x56, 3), 1, 2, 3]))).toEqual({ sid: "1a2b3c4d", index: 3, data: Uint8Array.from([1, 2, 3]) });
    expect(mediaPiece(Uint8Array.from([...head(0x57, 0), 1, 2, 0x99]))).toEqual({ sid: "1a2b3c4d", index: 0, data: Uint8Array.from([1, 2]) });
    expect(mediaPiece(Uint8Array.from([...head(0x58, 1), 7, 0x45]))).toEqual({ sid: "1a2b3c4d", index: 1, data: Uint8Array.from([7]), left: 5 });
    expect(mediaPiece(Uint8Array.from([...head(0x58, 2), 7, 0xc0]))?.left).toBe(0);  // resend 3, none left
  });
  it("ignores requests and pieces with no data", () => {
    expect(mediaPiece(Uint8Array.from([0x72, 0x1a, 0x2b, 0x3c, 0x4d, 1, 1, 2, 3, 4, 5, 6, 0]))).toBeNull();
    expect(mediaPiece(Uint8Array.from(head(0x56, 0)))).toBeNull();
    expect(mediaPiece(Uint8Array.from([...head(0x57, 0), 9]))).toBeNull();   // only the salt
    expect(mediaPiece(new Uint8Array(0))).toBeNull();
  });
  it("joins the leading pieces, and says when the whole clip is here", () => {
    const p = new Map([[0, Uint8Array.of(1, 2)], [2, Uint8Array.of(5)], [9, Uint8Array.of(9)]]);
    expect(joinPieces(p, 3)).toEqual({ have: 2, complete: false, prefix: Buffer.from([1, 2]) });   // 9: past the end
    p.set(1, Uint8Array.of(3, 4));
    expect(joinPieces(p, 3)).toEqual({ have: 3, complete: true, prefix: Buffer.from([1, 2, 3, 4, 5]) });
  });
});

describe("media requests", () => {
  const key = Uint8Array.from([0x30, 0xae, 0x5a, 0xbc, 0x11, 0x22, 0x33, 0x44]);
  it("lists the missing pieces after the session id, flags and the radio's key, then the salt's repeats", () => {
    // salt 0x21: repeat missing[(0x21 >> 4) % 3] = missing[2] (0x21 & 15) + 1 = 2 times
    expect([...mediaRequest("1a2b3c4d", key, [7, 2, 9], 0x21)]).toEqual([
      0x72, 0x1a, 0x2b, 0x3c, 0x4d, 0x0b, 0x30, 0xae, 0x5a, 0xbc, 0x11, 0x22, 5, 2, 7, 9, 9, 9]);
  });
  it("sorts, drops repeats and out-of-range indexes, and caps the list to fit one packet", () => {
    expect([...mediaRequest("00000001", key, [3, 3, -1, 255, 1.5, 1], 0).subarray(12)]).toEqual([3, 1, 3, 1]);
    const all = Array.from({ length: 200 }, (_, i) => i), r = mediaRequest("00000001", key, all, 0xff);
    expect(r[12]).toBe(MEDIA_REQUEST_MAX + 16);
    expect(r.length).toBe(13 + MEDIA_REQUEST_MAX + 16);
    expect(r.length).toBeLessThanOrEqual(163);  // the largest channel data payload
    expect(r[13 + MEDIA_REQUEST_MAX - 1]).toBe(MEDIA_REQUEST_MAX - 1);
  });
  it("is different for each salt, so repeaters don't drop a request as already passed on", () => {
    const a = Buffer.from(mediaRequest("1a2b3c4d", key, [4, 5], 7)), b = Buffer.from(mediaRequest("1a2b3c4d", key, [4, 5], 8));
    expect(a.equals(b)).toBe(false);
  });
  it("refuses a bad session id or a missing key", () => {
    expect(() => mediaRequest("xyz", key, [1], 0)).toThrow(/8 hex/);
    expect(() => mediaRequest("1a2b3c4d", new Uint8Array(3), [1], 0)).toThrow(/key/);
  });
});
