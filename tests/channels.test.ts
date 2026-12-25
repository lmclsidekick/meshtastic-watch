// MeshCore channel names and keys: hashtag, private, public and shared links.
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { hashtagName, hashtagKey, parseKey, channelLink, parseChannelLink, channelKind, resolveChannel, PUBLIC_KEY_HEX } from "../src/channels.js";

const sha16 = (s: string) => createHash("sha256").update(s, "utf8").digest().subarray(0, 16).toString("hex");

describe("channels", () => {
  it("makes a hashtag channel's name as everyone else does: #, A-Z lowercased", () => {
    expect(hashtagName("Seattle")).toBe("#seattle");
    expect(hashtagName("  ##MediaMesh ")).toBe("#mediamesh");
    expect(hashtagName("#bot-oly_2")).toBe("#bot-oly_2");
    expect(hashtagName("#Zürich")).toBe("#zürich");                                // only A-Z change, as the apps do
    for (const bad of ["", "#", "two words", "#a.b", "#40", "#-x", "#" + "a".repeat(31)]) expect(() => hashtagName(bad)).toThrow();
    expect(hashtagName("#" + "a".repeat(30))).toHaveLength(31);
  });

  it("works out a hashtag channel's key from its name", () => {
    expect(hashtagKey("#seattle").toString("hex")).toBe(sha16("#seattle"));
    expect(hashtagKey("#seattle")).toHaveLength(16);
  });

  it("reads a pasted key, ignoring spaces and dashes", () => {
    expect(parseKey("0123 4567-89ab cdef 0123 4567 89AB CDEF").toString("hex")).toBe("0123456789abcdef0123456789abcdef");
    expect(() => parseKey("0123")).toThrow(/32 hex digits.*has 4/);
    expect(() => parseKey("0".repeat(32))).toThrow(/empty slot/);
  });

  it("makes and reads channel links", () => {
    const key = Buffer.from("00112233445566778899aabbccddeeff", "hex");
    const link = channelLink("Family & friends", key);
    expect(link).toBe("meshcore://channel/add?name=Family%20%26%20friends&secret=00112233445566778899aabbccddeeff");
    expect(parseChannelLink(link)).toEqual({ name: "Family & friends", key });
    expect(parseChannelLink("https://example.com")).toBeNull();
    expect(parseChannelLink("meshcore://channel/add?name=x")).toBeNull();
  });

  it("tells public, hashtag and private channels apart", () => {
    expect(channelKind("Public", Buffer.from(PUBLIC_KEY_HEX, "hex"))).toBe("public");
    expect(channelKind("#seattle", hashtagKey("#seattle"))).toBe("hashtag");
    expect(channelKind("#Seattle", hashtagKey("#seattle"))).toBe("hashtag");      // spelled with capitals on the radio
    expect(channelKind("#seattle", Buffer.alloc(16, 9))).toBe("private");          // a # name with its own key
    expect(channelKind("Family", Buffer.alloc(16, 9))).toBe("private");
  });

  it("resolves each kind of request from the page", () => {
    expect(resolveChannel({ kind: "public" })).toEqual({ name: "Public", key: Buffer.from(PUBLIC_KEY_HEX, "hex"), kind: "public" });
    expect(resolveChannel({ kind: "hashtag", name: "Hikers" })).toEqual({ name: "#hikers", key: hashtagKey("#hikers"), kind: "hashtag" });
    expect(resolveChannel({ kind: "private", name: " Family " }, () => Buffer.alloc(16, 5))).toEqual({ name: "Family", key: Buffer.alloc(16, 5), kind: "private" });
    expect(resolveChannel({ kind: "private", name: "Team", key: "ab".repeat(16) }).key.toString("hex")).toBe("ab".repeat(16));
    expect(resolveChannel({ kind: "link", link: channelLink("#hikers", hashtagKey("#hikers")) }).kind).toBe("hashtag");
    expect(resolveChannel({ kind: "link", link: channelLink("Team", Buffer.alloc(16, 3)) })).toMatchObject({ name: "Team", kind: "private" });
    expect(() => resolveChannel({ kind: "private", name: "#hikers" })).toThrow(/hashtag/);
    expect(() => resolveChannel({ kind: "private", name: "" })).toThrow(/name/);
    expect(() => resolveChannel({ kind: "private", name: "é".repeat(16) })).toThrow(/31 bytes/); // 32 bytes of UTF-8
    expect(() => resolveChannel({ kind: "link", link: "nope" })).toThrow(/channel link/);
    expect(() => resolveChannel({ kind: "nope" } as any)).toThrow(/kind of channel/);
  });
});
