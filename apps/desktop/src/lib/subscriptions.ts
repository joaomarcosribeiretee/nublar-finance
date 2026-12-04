import type { SubscriptionItem, Subscriptions } from "@/lib/queries";

/** Width (0–100) of an item's bar: its share of the monthly total. */
export function shareOfTotal(amount: string, total: string): number {
  const whole = BigInt(total);
  if (whole <= 0n) return 0;
  return Number((BigInt(amount) * 10000n) / whole) / 100;
}

/** What deserves a look this month: charges that went up, then new ones. */
export function subscriptionAlerts(data: Pick<Subscriptions, "items">): {
  increased: SubscriptionItem[];
  added: SubscriptionItem[];
} {
  return {
    increased: data.items
      .filter((item) => item.increase !== null)
      .sort((a, b) => (BigInt(b.increase!) > BigInt(a.increase!) ? 1 : -1)),
    added: data.items.filter((item) => item.isNew),
  };
}
