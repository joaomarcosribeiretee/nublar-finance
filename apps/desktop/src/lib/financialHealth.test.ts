import { describe, expect, it } from "vitest";
import { SAVINGS_GOAL_OPTIONS, commitmentTone, goalProgress, pointsToGoal } from "@/lib/financialHealth";

describe("commitmentTone", () => {
  it("is comfortable up to half the income, tight up to 70%", () => {
    expect(commitmentTone(3812)).toBe("positive");
    expect(commitmentTone(5000)).toBe("positive");
    expect(commitmentTone(6500)).toBe("warning");
    expect(commitmentTone(7001)).toBe("negative");
    expect(commitmentTone(null)).toBe("positive");
  });
});

describe("goalProgress", () => {
  it("fills the bar up to the goal", () => {
    expect(goalProgress(1000, 2000)).toBe(50);
    expect(goalProgress(5562, 2000)).toBe(100);
    expect(goalProgress(-300, 2000)).toBe(0);
    expect(goalProgress(null, 2000)).toBe(0);
  });
});

describe("pointsToGoal", () => {
  it("rounds the missing points up and stops at the goal", () => {
    expect(pointsToGoal(1250, 2000)).toBe(8);
    expect(pointsToGoal(2000, 2000)).toBe(0);
    expect(pointsToGoal(null, 2000)).toBe(20);
  });
});

describe("SAVINGS_GOAL_OPTIONS", () => {
  it("goes from 5% to 50% and includes the 20% default", () => {
    expect(SAVINGS_GOAL_OPTIONS[0]).toBe(500);
    expect(SAVINGS_GOAL_OPTIONS.at(-1)).toBe(5000);
    expect(SAVINGS_GOAL_OPTIONS).toContain(2000);
  });
});
