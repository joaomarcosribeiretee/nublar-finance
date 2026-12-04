import { competenceMonth, type LedgerEntry } from '../ledger/ledger';
import { shiftMonth } from '../ledger/month';
import {
  occurrenceAmount,
  occurrenceMonths,
  planEndMonth,
} from '../ledger/recurring';

export type SubscriptionRule = {
  id: string;
  type: string;
  description: string;
  categoryId: string;
  cardId: string | null;
  amount: bigint;
  dayOfMonth: number;
  startMonth: string;
  endMonth: string | null;
  installments: number | null;
};

export type OccurrenceRow = {
  recurringRuleId: string | null;
  occurrence: string | null;
  status: string;
  amount: bigint;
};

/** Share in basis points (1% = 100); null when the base is not positive. */
function shareBps(part: bigint, whole: bigint): number | null {
  return whole > 0n ? Number((part * 10000n) / whole) : null;
}

/**
 * What a rule charges in `month`: the occurrence's own amount when it exists
 * (edited, e.g. a dollar charge with IOF), the rule's otherwise. Null when the
 * rule has no occurrence that month or it was skipped.
 */
function chargeIn(
  rule: SubscriptionRule,
  month: string,
  rows: Map<string, OccurrenceRow>,
): bigint | null {
  const plan = { ...rule, endMonth: planEndMonth(rule) };
  if (occurrenceMonths(plan, month, month).length === 0) return null;
  const row = rows.get(`${rule.id}:${month}`);
  if (row?.status === 'CANCELED') return null;
  return row?.amount ?? occurrenceAmount(rule, month).amount;
}

/**
 * Block "Assinaturas": the user's monthly recurring expenses in `month`
 * (installment plans are debts, not subscriptions), their share of the
 * month's income, the yearly cost of each, which ones went up against the
 * previous month and which ones started this month.
 */
export function subscriptions(input: {
  month: string;
  rules: SubscriptionRule[];
  rows: OccurrenceRow[];
  entries: LedgerEntry[];
  categories: Map<string, string>;
}) {
  const { month, entries, categories } = input;
  const previousMonth = shiftMonth(month, -1);
  const rows = new Map(
    input.rows.map((row) => [`${row.recurringRuleId}:${row.occurrence}`, row]),
  );

  // Income of the month: recurring income as planned (it may still be
  // pending early in the month) plus any other income already received.
  let income = 0n;
  for (const entry of entries) {
    if (
      entry.type === 'INCOME' &&
      !entry.recurring &&
      (entry.status ?? 'POSTED') === 'POSTED' &&
      competenceMonth(entry) === month
    ) {
      income += entry.amount;
    }
  }
  for (const rule of input.rules) {
    if (rule.type !== 'INCOME') continue;
    income += chargeIn(rule, month, rows) ?? 0n;
  }

  const items = [];
  for (const rule of input.rules) {
    if (rule.type !== 'EXPENSE' || rule.installments) continue;
    const amount = chargeIn(rule, month, rows);
    if (amount === null) continue;
    const previous = chargeIn(rule, previousMonth, rows);
    const increase =
      previous !== null && amount > previous ? amount - previous : null;
    items.push({
      id: rule.id,
      description: rule.description,
      category: {
        id: rule.categoryId,
        name: categories.get(rule.categoryId) ?? '',
      },
      onCard: rule.cardId !== null,
      dayOfMonth: rule.dayOfMonth,
      amount,
      yearly: amount * 12n,
      previous,
      increase,
      increaseBps:
        increase !== null && previous ? shareBps(increase, previous) : null,
      isNew: rule.startMonth === month,
    });
  }
  items.sort((a, b) =>
    a.amount === b.amount
      ? a.description.localeCompare(b.description)
      : a.amount > b.amount
        ? -1
        : 1,
  );

  const total = items.reduce((sum, item) => sum + item.amount, 0n);
  return {
    month,
    total,
    yearly: total * 12n,
    income,
    incomeBps: shareBps(total, income),
    count: items.length,
    items,
    increases: items.filter((item) => item.increase !== null).map((i) => i.id),
    added: items.filter((item) => item.isNew).map((i) => i.id),
  };
}
