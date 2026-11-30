import { describe, expect, it } from "vitest";
import { parseWarmup, WARMUP_MAX_ITEMS, WARMUP_MAX_LENGTH } from "./warmup";

describe("parseWarmup", () => {
  it("splits lines, trims and drops blanks", () => {
    expect(parseWarmup("  Arm circles \r\n\n 10 band pull-aparts\n   \n")).toEqual(["Arm circles", "10 band pull-aparts"]);
  });
  it("handles empty input", () => {
    expect(parseWarmup(null)).toEqual([]);
    expect(parseWarmup("")).toEqual([]);
  });
  it("caps the number of items and their length", () => {
    expect(parseWarmup(Array.from({ length: 30 }, (_, i) => `x${i}`).join("\n"))).toHaveLength(WARMUP_MAX_ITEMS);
    expect(parseWarmup("a".repeat(500))[0]).toHaveLength(WARMUP_MAX_LENGTH);
  });
});
