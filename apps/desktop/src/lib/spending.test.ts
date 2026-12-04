import { describe, expect, it } from "vitest";
import type { SpendingDay } from "@/lib/queries";
import { calendarWeeks, heatClass, sparklinePoints } from "@/lib/spending";

function month(first: string, length: number): SpendingDay[] {
  const [y, m] = first.split("-");
  return Array.from({ length }, (_, i) => ({
    date: `${y}-${m}-${String(i + 1).padStart(2, "0")}`,
    amount: "0",
    count: 0,
    level: 0,
    high: false,
  }));
}

describe("calendarWeeks", () => {
  it("starts on Sunday and pads both edges", () => {
    // December 2026 starts on a Tuesday.
    const weeks = calendarWeeks(month("2026-12", 31));
    expect(weeks).toHaveLength(5);
    expect(weeks[0].slice(0, 3).map((d) => d?.date ?? null)).toEqual([null, null, "2026-12-01"]);
    expect(weeks[4].map((d) => d?.date ?? null)).toEqual([
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      null,
      null,
    ]);
  });

  it("is empty without days", () => {
    expect(calendarWeeks([])).toEqual([]);
  });
});

describe("sparklinePoints", () => {
  it("scales to the tallest month and skips months without data", () => {
    expect(sparklinePoints([null, "30000", "15000", "0"], 30, 10)).toBe("10,0 20,5 30,10");
  });

  it("stays flat when nothing was spent", () => {
    expect(sparklinePoints(["0", "0"], 10, 10)).toBe("0,10 10,10");
  });
});

describe("heatClass", () => {
  it("uses token colours only, stronger with the level", () => {
    expect([0, 1, 2, 3, 4].map(heatClass)).toEqual([
      "bg-surface-2",
      "bg-accent/20",
      "bg-accent/40",
      "bg-accent/65",
      "bg-accent",
    ]);
  });
});
