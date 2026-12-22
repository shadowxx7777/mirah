import { describe, expect, it } from "vitest";
import { buildInsights, classifyGap, computeComparisons } from "./reportLogic";

const self = {
  confidence: 5, thinking: 4, kindness: 4, communication: 3, credibility: 5,
  responsibility: 4, cooperation: 4, leadership: 2, listening: 3, presence: 3,
};

describe("classifyGap", () => {
  it("blind spot when others rate much lower", () => {
    expect(classifyGap(-1.2)).toBe("blind-spot");
  });
  it("hidden strength when others rate much higher", () => {
    expect(classifyGap(1.5)).toBe("hidden-strength");
  });
  it("common ground within 0.5", () => {
    expect(classifyGap(0.3)).toBe("common-ground");
    expect(classifyGap(-0.5)).toBe("common-ground");
  });
  it("slight gap in between", () => {
    expect(classifyGap(0.8)).toBe("slight-gap");
  });
});

describe("computeComparisons", () => {
  it("averages respondents per axis", () => {
    const responses = [
      { ...self, leadership: 5 },
      { ...self, leadership: 4 },
      { ...self, leadership: 3 },
    ];
    const comps = computeComparisons(self, responses);
    const leadership = comps.find((c) => c.axis === "leadership")!;
    expect(leadership.others).toBe(4);
    expect(leadership.gap).toBe(2);
    expect(leadership.category).toBe("hidden-strength");
  });

  it("produces insights including growth focus", () => {
    const responses = [self, self, self];
    const insights = buildInsights(computeComparisons(self, responses));
    expect(insights.length).toBeGreaterThan(0);
    expect(insights[0].kind).toBe("top-strength-others");
  });
});
