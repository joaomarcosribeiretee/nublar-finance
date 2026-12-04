import { describe, expect, it } from "vitest";
import { budgetCellClass, budgetTextClass } from "./budgetPlan";

describe("budget plan colours", () => {
  it("maps each status to a token colour, untracked months stay neutral", () => {
    expect(budgetCellClass("OK")).toBe("bg-positive/25");
    expect(budgetCellClass("WARNING")).toBe("bg-warning/35");
    expect(budgetCellClass("OVER", true)).toBe("bg-negative");
    expect(budgetCellClass(null)).toBe("bg-surface-2");
  });

  it("only colours amounts that need attention", () => {
    expect(budgetTextClass("OK")).toBe("");
    expect(budgetTextClass("WARNING")).toBe("text-warning");
    expect(budgetTextClass("OVER")).toBe("text-negative");
  });
});
