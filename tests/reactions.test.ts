import { describe, expect, it } from "vitest";
import { REACTION_EMOJIS, longHash, parseReaction, reactionHashes, reactionText, shortHash } from "../src/reactions.js";

describe("phone app reactions", () => {
  it("hashes a message as the phone apps do", () => {
    // Both forms were checked against reactions heard on air; these pin the results
    expect(shortHash(1_800_000_000, "Rosa", "nice photo")).toBe("1d01"); // a channel message: the sender's name counts
    expect(shortHash(1_800_000_000, undefined, "nice photo")).toBe("f482"); // a direct message: no name
    expect(shortHash(1_800_000_000, "Rosa", "nice pizza")).toBe("1d01"); // only the first 5 characters count
    expect(longHash(1_800_000_000, "nice photo")).toBe("byfv92hs");
    expect(longHash(1_800_000_001, "nice photo")).not.toBe("byfv92hs");
    expect(reactionHashes(1_800_000_000, "Rosa", "nice photo")).toEqual({ short: "1d01", long: "byfv92hs" });
  });

  it("keeps the phone apps' emoji order", () => {
    expect(REACTION_EMOJIS.length).toBe(184);
    expect(REACTION_EMOJIS.slice(0, 6)).toEqual(["👍", "❤️", "😂", "🎉", "👏", "🔥"]);
    expect(REACTION_EMOJIS[6]).toBe("😀"); // duplicates stay, so later indexes match
    expect(REACTION_EMOJIS[0xb7]).toBe("🚀");
  });

  it("reads both forms, and leaves ordinary messages alone", () => {
    expect(parseReaction("r:1d01:05")).toEqual({ emoji: "🔥", kind: "short", hash: "1d01" });
    expect(parseReaction("r:1d01:ff")).toBeNull(); // no such emoji
    expect(parseReaction("r:1D01:05")).toBeNull();
    expect(parseReaction("@[Rosa]👍\nbyfv92hs")).toEqual({ emoji: "👍", kind: "long", hash: "byfv92hs" });
    expect(parseReaction("👍@[Rosa]\nBYFV92HS")).toEqual({ emoji: "👍", kind: "long", hash: "byfv92hs" }); // older senders
    expect(parseReaction("👍️\nbyfv92hs")).toEqual({ emoji: "👍️", kind: "long", hash: "byfv92hs" }); // a direct message
    expect(parseReaction("@[Rosa] 👋\nbyfv92hs")?.emoji).toBe("👋");
    expect(parseReaction("ok\nbyfv92hs")).toBeNull();
    expect(parseReaction("👍👍\nbyfv92hs")).toBeNull();
    expect(parseReaction("👍\nbyfv92h")).toBeNull();
    expect(parseReaction("r:1d01:05 thanks")).toBeNull();
  });

  it("writes the long form, with the name on a channel", () => {
    expect(reactionText("🔥", "byfv92hs", "Rosa")).toBe("@[Rosa]🔥\nbyfv92hs");
    expect(reactionText("🔥", "byfv92hs")).toBe("🔥\nbyfv92hs");
    expect(parseReaction(reactionText("🦊", "byfv92hs", "Rosa"))).toEqual({ emoji: "🦊", kind: "long", hash: "byfv92hs" });
  });
});
