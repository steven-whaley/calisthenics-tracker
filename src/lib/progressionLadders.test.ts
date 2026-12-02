import { describe, expect, it } from "vitest";
import { PROGRESSION_LADDERS, ladderSuggestion } from "./progressionLadders";

describe("ladderSuggestion", () => {
  it("walks every ladder from the first step to the last", () => {
    for (const { steps } of PROGRESSION_LADDERS) {
      steps.forEach((names, i) => {
        for (const name of names) expect(ladderSuggestion(name)).toBe(steps[i + 1]?.[0] ?? null);
      });
    }
  });

  it("ignores case, punctuation, plurals and the long form of HSPU", () => {
    expect(ladderSuggestion("  tuck  planche ")).toBe("Advanced Tuck Planche");
    expect(ladderSuggestion("Pistol Squats")).toBeNull();
    expect(ladderSuggestion("muscle ups")).toBe("Strict Muscle-up");
    expect(ladderSuggestion("Wall Handstand Push-ups")).toBe("Deficit Wall HSPU");
    expect(ladderSuggestion("Wall HSPUs")).toBe("Deficit Wall HSPU");
  });

  it("leaves unknown names to the model", () => {
    expect(ladderSuggestion("Dip")).toBeUndefined();
    expect(ladderSuggestion("Weighted Pull-up")).toBeUndefined();
  });
});
