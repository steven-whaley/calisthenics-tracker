import { describe, expect, it } from "vitest";
import { matchesBodyParts, parseBodyParts } from "./bodyParts";

describe("parseBodyParts", () => {
  it("keeps known tags, de-duplicates and orders them", () => {
    expect(parseBodyParts(["legs", "chest", "legs", "nonsense", ""])).toEqual(["chest", "legs"]);
  });
  it("accepts a single value, null and junk", () => {
    expect(parseBodyParts("core")).toEqual(["core"]);
    expect(parseBodyParts(null)).toEqual([]);
    expect(parseBodyParts(undefined)).toEqual([]);
    expect(parseBodyParts(["__proto__", "constructor"])).toEqual([]);
  });
});

describe("matchesBodyParts", () => {
  it("matches everything with no filter", () => {
    expect(matchesBodyParts([], [])).toBe(true);
  });
  it("matches when any selected tag is shared", () => {
    expect(matchesBodyParts(["chest", "arms"], ["back", "arms"])).toBe(true);
    expect(matchesBodyParts(["chest"], ["back", "arms"])).toBe(false);
    expect(matchesBodyParts([], ["back"])).toBe(false);
  });
});
