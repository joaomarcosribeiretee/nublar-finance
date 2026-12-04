import { dayOf } from '../ledger/cards';
import { competenceMonth, type LedgerEntry } from '../ledger/ledger';
import { shiftMonth } from '../ledger/month';
import { budgetStatus, type BudgetStatus } from '../ledger/planning';

/** Months shown in the budget history grid, the browsed one included. */
export const BUDGET_HISTORY_MONTHS = 6;

/**
 * Days still ahead in `month`, today included: what "per day" divides by.
 * A past month has none; a future one has all its days.
 */
export function daysLeftIn(month: string, today: string): number {
  const last = Number(dayOf(month, 31).slice(8, 10));
  const current = today.slice(0, 7);
  if (month < current) return 0;
  if (month > current) return last;
  return last - Number(today.slice(8, 10)) + 1;
}

/** What can still be spent each day without passing the limit (floored). */
export function perDay(remaining: bigint, days: number): bigint | null {
  if (days <= 0) return null;
  return remaining > 0n ? remaining / BigInt(days) : 0n;
}

/** Confirmed expenses per category in `month`, card charges by invoice month. */
export function spentByCategory(
  entries: LedgerEntry[],
  month: string,
): Map<string, bigint> {
  const spent = new Map<string, bigint>();
  for (const entry of entries) {
    if (
      entry.type !== 'EXPENSE' ||
      (entry.status ?? 'POSTED') !== 'POSTED' ||
      competenceMonth(entry) !== month
    ) {
      continue;
    }
    const key = entry.categoryId ?? '';
    spent.set(key, (spent.get(key) ?? 0n) + entry.amount);
  }
  return spent;
}

type Budget = { categoryId: string; name: string; amount: bigint };

type Line = {
  limit: bigint;
  spent: bigint;
  remaining: bigint;
  usedBps: number;
  status: BudgetStatus;
  perDay: bigint | null;
};

function line(spent: bigint, limit: bigint, days: number): Line {
  const status = budgetStatus(spent, limit);
  return { limit, spent, ...status, perDay: perDay(status.remaining, days) };
}

/**
 * "Quanto ainda posso gastar": the month against each limit, what fits per
 * remaining day, the categories that need attention (≥ 80%) and how each
 * category did against its limit in the last months. Limits are the same
 * every month (decision 0003), so the history uses today's limit.
 */
export function budgetPlan(input: {
  month: string;
  today: string;
  budgets: Budget[];
  entries: LedgerEntry[];
}) {
  const { month, today, budgets, entries } = input;
  const days = daysLeftIn(month, today);
  const spent = spentByCategory(entries, month);

  const items = budgets
    .map((budget) => ({
      category: { id: budget.categoryId, name: budget.name },
      ...line(spent.get(budget.categoryId) ?? 0n, budget.amount, days),
    }))
    .sort((a, b) => b.usedBps - a.usedBps);
  const totals = line(
    items.reduce((sum, item) => sum + item.spent, 0n),
    items.reduce((sum, item) => sum + item.limit, 0n),
    days,
  );

  // Months before the first entry were not tracked: no colour, not "within".
  let firstMonth: string | null = null;
  for (const entry of entries) {
    const m = competenceMonth(entry);
    if (firstMonth === null || m < firstMonth) firstMonth = m;
  }
  const months = Array.from({ length: BUDGET_HISTORY_MONTHS }, (_, index) =>
    shiftMonth(month, index - (BUDGET_HISTORY_MONTHS - 1)),
  );
  const spentPerMonth = new Map(
    months.map((m) => [m, spentByCategory(entries, m)]),
  );
  const history = items.map((item) => ({
    category: item.category,
    limit: item.limit,
    cells: months.map((m) => {
      const tracked =
        firstMonth !== null && m >= firstMonth && m <= today.slice(0, 7);
      const value = spentPerMonth.get(m)?.get(item.category.id) ?? 0n;
      return {
        month: m,
        spent: value,
        status: tracked ? budgetStatus(value, item.limit).status : null,
      };
    }),
  }));

  return {
    month,
    daysLeft: days,
    totals,
    items,
    attention: items.filter((item) => item.status !== 'OK'),
    history: { months, rows: history },
  };
}
