import {
  invoiceDates,
  invoiceMonthFor,
  invoiceStatus,
  type CardCycle,
} from '../ledger/cards';
import { cardDebt, invoiceTotals, type LedgerEntry } from '../ledger/ledger';
import { shiftMonth } from '../ledger/month';

/** Invoices drawn per card, the browsed month included. */
export const CARD_HISTORY_MONTHS = 12;
/** Upcoming invoices shown as already committed to installments. */
export const COMMITTED_MONTHS = 6;

export type OverviewCard = CardCycle & {
  id: string;
  name: string;
  limit: bigint;
};

/** One installment row of a purchase or of a card installment plan. */
export type InstallmentRow = {
  cardId: string | null;
  purchaseId: string | null;
  recurringRuleId: string | null;
  description: string;
  amount: bigint;
  invoiceMonth: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
};

function usage(used: bigint, limit: bigint): number | null {
  return limit > 0n ? Number((used * 10000n) / limit) : null;
}

/**
 * The invoice the user is dealing with today: a closed one still unpaid,
 * otherwise the open one that today's purchases go into.
 */
function currentInvoiceMonth(
  card: OverviewCard,
  entries: LedgerEntry[],
  today: string,
): string {
  const open = invoiceMonthFor(today, card);
  const previous = shiftMonth(open, -1);
  const status = invoiceStatus({
    ...invoiceTotals(card.id, previous, entries),
    ...invoiceDates(previous, card),
    today,
  });
  return status === 'CLOSED' || status === 'OVERDUE' ? previous : open;
}

/**
 * What makes up an invoice: purchases already confirmed, charges still
 * scheduled (recurring ones not billed yet) and installments.
 */
export function invoiceBreakdown(
  cardId: string,
  month: string,
  entries: LedgerEntry[],
) {
  let confirmed = 0n;
  let scheduled = 0n;
  let installments = 0n;
  for (const entry of entries) {
    const status = entry.status ?? 'POSTED';
    if (
      entry.type !== 'EXPENSE' ||
      status === 'CANCELED' ||
      entry.cardId !== cardId ||
      entry.invoiceMonth !== month
    ) {
      continue;
    }
    if ((entry.installmentCount ?? 0) > 1) installments += entry.amount;
    else if (status === 'PENDING') scheduled += entry.amount;
    else confirmed += entry.amount;
  }
  return {
    confirmed,
    scheduled,
    installments,
    total: confirmed + scheduled + installments,
  };
}

/**
 * Block "Cartões e faturas", own cards only: twelve invoices per card, how
 * much of the limit is used now and once the scheduled charges land, what
 * the invoice at hand is made of, the installments already sitting on the
 * coming invoices and when each installment plan ends.
 */
export function cardsOverview(input: {
  month: string;
  today: string;
  cards: OverviewCard[];
  entries: LedgerEntry[];
  installments: InstallmentRow[];
}) {
  const { month, today, entries } = input;
  const cards = [...input.cards].sort((a, b) => a.name.localeCompare(b.name));
  const months = Array.from({ length: CARD_HISTORY_MONTHS }, (_, i) =>
    shiftMonth(month, i - (CARD_HISTORY_MONTHS - 1)),
  );

  const opens = new Map(
    cards.map((card) => [card.id, invoiceMonthFor(today, card)]),
  );

  const items = cards.map((card) => {
    const open = opens.get(card.id)!;
    const used = cardDebt(card.id, entries);
    // Charges already scheduled up to the open invoice will take limit too.
    let pending = 0n;
    for (const entry of entries) {
      if (
        entry.cardId === card.id &&
        entry.type === 'EXPENSE' &&
        entry.status === 'PENDING' &&
        (entry.invoiceMonth ?? '') <= open
      ) {
        pending += entry.amount;
      }
    }
    const forecast = used + pending;
    const nextMonth = currentInvoiceMonth(card, entries, today);
    const dates = invoiceDates(nextMonth, card);
    return {
      id: card.id,
      name: card.name,
      limit: card.limit,
      used,
      usedBps: usage(used, card.limit),
      forecast,
      forecastBps: usage(forecast, card.limit),
      next: {
        month: nextMonth,
        ...dates,
        ...invoiceBreakdown(card.id, nextMonth, entries),
      },
      history: months.map((m) => ({
        month: m,
        total: invoiceTotals(card.id, m, entries).total,
      })),
    };
  });

  // Installments already sitting on the coming invoices, from the open one.
  const known = new Set(cards.map((card) => card.id));
  const rows = input.installments.filter(
    (row) =>
      row.cardId !== null &&
      known.has(row.cardId) &&
      row.invoiceMonth !== null &&
      (row.installmentCount ?? 0) > 1,
  );
  const firstOpen = [...opens.values()].sort()[0] ?? month;
  const committedMonths = Array.from({ length: COMMITTED_MONTHS }, (_, i) =>
    shiftMonth(firstOpen, i),
  );
  const committed = committedMonths.map((m) => ({
    month: m,
    amount: rows
      .filter((row) => row.invoiceMonth === m)
      .reduce((sum, row) => sum + row.amount, 0n),
  }));

  // Each plan with what is still ahead of it, from each card's open invoice.
  const plans = new Map<
    string,
    {
      key: string;
      description: string;
      card: { id: string; name: string };
      installment: bigint;
      count: number;
      left: number;
      leftTotal: bigint;
      nextNumber: number;
      endMonth: string;
    }
  >();
  const names = new Map(cards.map((card) => [card.id, card.name]));
  for (const row of rows) {
    const cardId = row.cardId!;
    if (row.invoiceMonth! < opens.get(cardId)!) continue;
    const key = row.purchaseId
      ? `purchase:${row.purchaseId}`
      : row.recurringRuleId
        ? `rule:${row.recurringRuleId}`
        : `${cardId}:${row.description}:${row.installmentCount}`;
    const plan = plans.get(key) ?? {
      key,
      description: row.description,
      card: { id: cardId, name: names.get(cardId) ?? '' },
      installment: row.amount,
      count: row.installmentCount!,
      left: 0,
      leftTotal: 0n,
      nextNumber: row.installmentNumber ?? 1,
      endMonth: row.invoiceMonth!,
    };
    plan.left += 1;
    plan.leftTotal += row.amount;
    if ((row.installmentNumber ?? 0) < plan.nextNumber) {
      plan.nextNumber = row.installmentNumber ?? plan.nextNumber;
      plan.installment = row.amount;
    }
    if (row.invoiceMonth! > plan.endMonth) plan.endMonth = row.invoiceMonth!;
    plans.set(key, plan);
  }

  return {
    month,
    months,
    cards: items,
    totals: {
      limit: items.reduce((sum, card) => sum + card.limit, 0n),
      used: items.reduce((sum, card) => sum + card.used, 0n),
      forecast: items.reduce((sum, card) => sum + card.forecast, 0n),
    },
    committed,
    plans: [...plans.values()].sort((a, b) =>
      a.endMonth === b.endMonth
        ? a.description.localeCompare(b.description)
        : a.endMonth < b.endMonth
          ? -1
          : 1,
    ),
  };
}
