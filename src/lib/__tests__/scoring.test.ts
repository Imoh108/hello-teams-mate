import { describe, it, expect } from "vitest";
import { computePoints, POLL_POINTS } from "../scoring";

describe("scoring", () => {
  it("correct answer at t=0 scores 1000", () => expect(computePoints(true, 0, 20)).toBe(1000));
  it("correct answer at buzzer scores 500", () => expect(computePoints(true, 20000, 20)).toBe(500));
  it("wrong answer scores 0", () => expect(computePoints(false, 0, 20)).toBe(0));
  it("poll vote is worth 100", () => expect(POLL_POINTS).toBe(100));
});
