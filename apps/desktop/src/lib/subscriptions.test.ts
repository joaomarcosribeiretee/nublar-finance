import { describe, expect, it } from "vitest";
import type { SubscriptionItem } from "@/lib/queries";
import { shareOfTotal, subscriptionAlerts } from "@/lib/subscriptions";

function item(id: string, fields: Partial<SubscriptionItem> = {}): SubscriptionItem {
  return {
    id,
    description: id,
    category: { id: "subs", name: "Assinaturas" },
    onCard: true,
    dayOfMonth: 10,
    amount: "1000",
    yearly: "12000",
    previous: "1000",
    increase: null,
    increaseBps: null,
    isNew: false,
    ...fields,
  };
}

describe("shareOfTotal", () => {
  it("is the item's share of the month, in percent", () => {
    expect(shareOfTotal("2990", "169640")).toBeCloseTo(1.76);
    expect(shareOfTotal("150000", "150000")).toBe(100);
  });

  it("is zero without a total", () => {
    expect(shareOfTotal("0", "0")).toBe(0);
  });
});

describe("subscriptionAlerts", () => {
  it("lists the biggest increase first, then what is new", () => {
    const alerts = subscriptionAlerts({
      items: [
        item("streaming"),
        item("ai", { increase: "660", increaseBps: 600 }),
        item("cloud", { increase: "1200", increaseBps: 2400 }),
        item("music", { isNew: true, previous: null }),
      ],
    });

    expect(alerts.increased.map((i) => i.id)).toEqual(["cloud", "ai"]);
    expect(alerts.added.map((i) => i.id)).toEqual(["music"]);
  });

  it("is empty when nothing changed", () => {
    expect(subscriptionAlerts({ items: [item("streaming")] })).toEqual({ increased: [], added: [] });
  });
});
