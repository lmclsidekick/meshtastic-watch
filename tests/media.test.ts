import { describe, it, expect } from "vitest";
import { mediaAnnouncement, mediaPiece, joinPieces, mediaRequest, mediaRequestOf, photoAnnouncement, pieceData, reverseRoute, textRequestOf, splitPieces, usableClip, voiceAnnouncement, MEDIA_DATA_TYPE, MEDIA_REQUEST_MAX, MEDIA_PIECE_BYTES } from "../src/media.js";

describe("media announcements", () => {
  it("reads photos, videos and voice clips, with their session id and piece count", () => {
    expect(MEDIA_DATA_TYPE).toBe(0x5643);
    const sid = 0x1a2b3c4d, b36 = sid.toString(36);
    expect(mediaAnnouncement(`VI1:${b36}:14:h:3p IMAGE the trailhead`)).toEqual({ kind: "photo", sid: "1a2b3c4d", pieces: 17, aspect: 1.33, mode: 40 });
    expect(mediaAnnouncement(`VV1:${b36}:15:6v:a VIDEO`)).toEqual({ kind: "video", sid: "1a2b3c4d", pieces: 247, seconds: 10, mode: 41 });
    expect(mediaAnnouncement("VE3:1ps9wxb:1:5:5")).toMatchObject({ kind: "voice", pieces: 5, seconds: 5, mode: 1 });
    expect(mediaAnnouncement("VM1:1ps9wxb:w:5:5 VOICE")).toMatchObject({ kind: "voice", mode: 32 });
    expect(mediaAnnouncement("VI1:a:14:1:0")).toEqual({ kind: "photo", sid: "0000000a", pieces: 1, mode: 40 });  // no aspect given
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

describe("voice clips", () => {
  it("announces one as the phone apps do: VE3, base36 session id, Codec2 mode 1 (1200), pieces and seconds, then the caption", () => {
    expect(voiceAnnouncement("1a2b3c4d", 8, 7.4, " on my way ")).toBe(`VE3:${0x1a2b3c4d.toString(36)}:1:8:7 on my way`);
    expect(voiceAnnouncement("0000000a", 20, 25)).toBe("VE3:a:1:k:k");                   // no caption; at most 20 s
    expect(mediaAnnouncement(voiceAnnouncement("1a2b3c4d", 8, 7))).toEqual({ kind: "voice", sid: "1a2b3c4d", pieces: 8, seconds: 7, mode: 1 });
  });
  it("leaves Mimi clips (VM1) alone: Watch can't play them", () => {
    expect(usableClip(mediaAnnouncement("VE3:1ps9wxb:5:5:5"))).toBe(true);                 // Codec2 1600
    expect(usableClip(mediaAnnouncement("VM1:1ps9wxb:w:5:5 VOICE"))).toBe(false);
    expect(usableClip(mediaAnnouncement("VI1:a:14:1:0"))).toBe(true);
    expect(usableClip(null)).toBe(false);
  });
});

describe("sending a photo", () => {
  it("announces it as the phone apps do: base36 session id, mode 40, pieces and aspect, then IMAGE and the caption", () => {
    expect(photoAnnouncement("0000002a", 18, 1.5, "  Trail  ")).toBe("VI1:16:14:i:46 IMAGE Trail");
    expect(photoAnnouncement("1a2b3c4d", 247, 4 / 3)).toBe(`VI1:${(0x1a2b3c4d).toString(36)}:14:6v:3p IMAGE`);
    expect(mediaAnnouncement(photoAnnouncement("1a2b3c4d", 247, 4 / 3, "x"))).toEqual({ kind: "photo", sid: "1a2b3c4d", pieces: 247, aspect: 1.33, mode: 40 });
    expect(photoAnnouncement("0000002a", 1, 50)).toMatch(/^VI1:16:14:1:go /);             // aspect at most 6:1 (600)
  });

  it("cuts it into 156-byte pieces, the last what's left", () => {
    const payload = Uint8Array.from({ length: 2 * MEDIA_PIECE_BYTES + 10 }, (_, i) => i & 0xff);
    expect(splitPieces(payload).map((p) => p.length)).toEqual([156, 156, 10]);
    expect(Buffer.concat(splitPieces(payload))).toEqual(Buffer.from(payload));
  });

  it("sends pieces plain, salted or marked, and reads them back the same", () => {
    const data = Uint8Array.of(1, 2, 3);
    expect([...pieceData("a1b2c3d4", 7, data)]).toEqual([0x56, 0xa1, 0xb2, 0xc3, 0xd4, 7, 1, 2, 3]);
    expect([...pieceData("a1b2c3d4", 7, data, { salt: 0x99 })]).toEqual([0x57, 0xa1, 0xb2, 0xc3, 0xd4, 7, 1, 2, 3, 0x99]);
    expect([...pieceData("a1b2c3d4", 7, data, { mark: (1 << 6) | 5 })]).toEqual([0x58, 0xa1, 0xb2, 0xc3, 0xd4, 7, 1, 2, 3, 0x45]);
    for (const extra of [undefined, { salt: 3 }, { mark: 0 }] as const)
      expect(mediaPiece(pieceData("a1b2c3d4", 7, data, extra))).toMatchObject({ sid: "a1b2c3d4", index: 7, data });
    expect(mediaPiece(pieceData("a1b2c3d4", 7, data, { mark: (2 << 6) | 9 }))?.left).toBe(9);
  });

  it("reads requests for its pieces: the session id, flags, who asks, the pieces, and a path when there is one", () => {
    const key = Uint8Array.of(1, 2, 3, 4, 5, 6);
    expect(mediaRequestOf(mediaRequest("a1b2c3d4", key, [9, 2, 5], 0))).toEqual({ sid: "a1b2c3d4", flags: 0x0b, key6: "010203040506", indices: [2, 5, 9] });
    const withPath = Uint8Array.from([0x72, 0xa1, 0xb2, 0xc3, 0xd4, 0x05, ...key, 2, 4, 8, 2, 0xaa, 0xbb]);
    expect(mediaRequestOf(withPath)).toEqual({ sid: "a1b2c3d4", flags: 0x05, key6: "010203040506", indices: [4, 8], path: Uint8Array.of(0xaa, 0xbb), pathLen: 2 });
    // 2-byte hashes: the length byte says one hop of two bytes
    const wide = Uint8Array.from([0x72, 0xa1, 0xb2, 0xc3, 0xd4, 0x04, ...key, 0, 0x41, 0xaa, 0xbb]);
    expect(mediaRequestOf(wide)).toMatchObject({ path: Uint8Array.of(0xaa, 0xbb), pathLen: 0x41 });
    expect(mediaRequestOf(Uint8Array.from([0x72, 0xa1, 0xb2, 0xc3, 0xd4, 0, ...key, 0]))).toMatchObject({ indices: [] }); // all of it
    expect(mediaRequestOf(Uint8Array.from([0x72, 0xa1, 0xb2, 0xc3, 0xd4, 1, ...key, 3, 1]))).toBeNull();            // cut short
    expect(mediaRequestOf(pieceData("a1b2c3d4", 1, Uint8Array.of(1, 2, 3, 4, 5, 6, 7, 8)))).toBeNull();               // a piece
  });

  it("reads VR3 text requests (direct messages) as the phone apps write them", () => {
    const sid = (0xa1b2c3d4).toString(36);
    expect(textRequestOf(`VR3:${sid}:a:5a1100030303`)).toEqual({ sid: "a1b2c3d4", flags: 0, key6: "5a1100030303", indices: [] });
    expect(textRequestOf(`VR3:${sid}:m1-3.7.a:5A1100030303`)).toEqual({ sid: "a1b2c3d4", flags: 1, key6: "5a1100030303", indices: [1, 2, 3, 7, 10] });
    for (const bad of [`VR3:${sid}:a:5a11`, `VR3:${sid}:x:5a1100030303`, `VR3:${sid}:m:5a1100030303`, `VR3:${sid}:a`, `hello`, `VR3:${sid}:m1-2-3:5a1100030303`])
      expect(textRequestOf(bad)).toBeNull();
  });

  it("turns a route around, keeping each hop's hash whole", () => {
    expect(reverseRoute({ len: 3, bytes: Uint8Array.of(1, 2, 3) })).toEqual({ len: 3, bytes: Uint8Array.of(3, 2, 1) });
    expect(reverseRoute({ len: 0x42, bytes: Uint8Array.of(1, 2, 3, 4) })).toEqual({ len: 0x42, bytes: Uint8Array.of(3, 4, 1, 2) });
    expect(reverseRoute({ len: 0, bytes: new Uint8Array(0) })).toEqual({ len: 0, bytes: new Uint8Array(0) });
  });
});
