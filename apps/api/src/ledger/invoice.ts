import { invoiceDates, invoiceStatus, type CardCycle } from './cards';
import { invoiceTotals, type LedgerEntry } from './ledger';

/** One card's invoice for a month: dates, totals and status. Pure. */
export function describeInvoice(
  card: CardCycle & { id: string },
  month: string,
  entries: LedgerEntry[],
  now: string,
) {
  const totals = invoiceTotals(card.id, month, entries);
  const dates = invoiceDates(month, card);
  const remaining = totals.total - totals.paid;
  return {
    month,
    ...dates,
    total: totals.total.toString(),
    paid: totals.paid.toString(),
    scheduled: totals.scheduled.toString(),
    remaining: (remaining > 0n ? remaining : 0n).toString(),
    status: invoiceStatus({ ...totals, ...dates, today: now }),
  };
}
