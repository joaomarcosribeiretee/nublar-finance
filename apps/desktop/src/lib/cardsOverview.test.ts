import { describe, expect, it } from "vitest";
import { barHeights, invoiceSegments, limitSegments, percentOf } from "@/lib/cardsOverview";

describe("percentOf", () => {
  it("is clamped between 0 and 100", () => {
    expect(percentOf("145000", "500000")).toBe(29);
    expect(percentOf("700000", "500000")).toBe(100);
    expect(percentOf("-100", "500000")).toBe(0);
    expect(percentOf("100", "0")).toBe(0);
  });
});

describe("limitSegments", () => {
  it("splits the bar into used now and scheduled on top", () => {
    expect(limitSegments({ limit: "500000", used: "145000", forecast: "150980" })).toEqual({
      used: 29,
      scheduled: 1.19,
    });
  });
});

describe("invoiceSegments", () => {
  it("gives each part its share of the invoice", () => {
    const segments = invoiceSegments({
      month: "2026-12",
      closingDate: "2026-12-02",
      dueDate: "2026-12-13",
      confirmed: "20000",
      scheduled: "2990",
      installments: "10000",
      total: "32990",
    });
    expect(segments.map((s) => [s.part, s.width])).toEqual([
      ["confirmed", 60.62],
      ["scheduled", 9.06],
      ["installments", 30.31],
    ]);
  });
});

describe("barHeights", () => {
  it("scales against the tallest bar", () => {
    expect(barHeights(["0", "20000", "40000"])).toEqual([0, 50, 100]);
    expect(barHeights(["0", "0"])).toEqual([0, 0]);
  });
});
