import type { CardInvoiceParts } from "@/lib/queries";

/** Percent (0–100) of `part` in `whole`, two decimals; 0 without a whole. */
export function percentOf(part: string, whole: string): number {
  const base = BigInt(whole);
  if (base <= 0n) return 0;
  const value = Number((BigInt(part) * 10000n) / base) / 100;
  return Math.min(Math.max(value, 0), 100);
}

/** Limit bar: what is used now, and the extra the scheduled charges add. */
export function limitSegments(card: { limit: string; used: string; forecast: string }): {
  used: number;
  scheduled: number;
} {
  const used = percentOf(card.used, card.limit);
  const extra = percentOf((BigInt(card.forecast) - BigInt(card.used)).toString(), card.limit);
  return { used, scheduled: Math.min(extra, 100 - used) };
}

export type InvoicePart = "confirmed" | "scheduled" | "installments";

/** Invoice bar: each part's share of the invoice, in display order. */
export function invoiceSegments(next: CardInvoiceParts): { part: InvoicePart; amount: string; width: number }[] {
  const parts: InvoicePart[] = ["confirmed", "scheduled", "installments"];
  return parts.map((part) => ({ part, amount: next[part], width: percentOf(next[part], next.total) }));
}

/** Bar heights (0–100) against the tallest value; empty values get none. */
export function barHeights(values: string[]): number[] {
  const top = values.reduce((max, value) => (BigInt(value) > max ? BigInt(value) : max), 0n);
  return values.map((value) => (top > 0n && BigInt(value) > 0n ? percentOf(value, top.toString()) : 0));
}
