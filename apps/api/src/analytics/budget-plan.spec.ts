import type { LedgerEntry } from '../ledger/ledger';
import { budgetPlan, daysLeftIn, perDay } from './budget-plan';

const expense = (
  amount: bigint,
  categoryId: string,
  date: string,
  extra: Partial<LedgerEntry> = {},
): LedgerEntry => ({
  type: 'EXPENSE',
  accountId: 'acc',
  destinationAccountId: null,
  amount,
  categoryId,
  date,
  ...extra,
});

const budgets = [
  { categoryId: 'food', name: 'Mercado', amount: 90000n },
  { categoryId: 'fun', name: 'Lazer', amount: 40000n },
  { categoryId: 'subs', name: 'Assinaturas', amount: 38500n },
];

describe('budget plan', () => {
  it('counts the days still ahead, today included', () => {
    expect(daysLeftIn('2026-12', '2026-12-04')).toBe(28);
    expect(daysLeftIn('2026-12', '2026-12-31')).toBe(1);
    expect(daysLeftIn('2027-02', '2026-12-04')).toBe(28);
    expect(daysLeftIn('2026-11', '2026-12-04')).toBe(0);
  });

  it('splits what is left per day in whole cents, never below zero', () => {
    expect(perDay(28000n, 28)).toBe(1000n);
    expect(perDay(1000n, 3)).toBe(333n);
    expect(perDay(-500n, 10)).toBe(0n);
    expect(perDay(1000n, 0)).toBeNull();
  });

  it('matches the month entries: card charges by invoice month', () => {
    const plan = budgetPlan({
      month: '2026-12',
      today: '2026-12-04',
      budgets,
      entries: [
        expense(30000n, 'food', '2026-12-02'),
        // Bought in November, billed on the December invoice.
        expense(10023n, 'food', '2026-11-08', {
          accountId: null,
          cardId: 'card',
          invoiceMonth: '2026-12',
        }),
        // Refund on the card lowers what was spent.
        expense(-1599n, 'food', '2026-11-09', {
          accountId: null,
          cardId: 'card',
          invoiceMonth: '2026-12',
        }),
        expense(38700n, 'fun', '2026-12-03'),
        expense(50000n, 'subs', '2026-12-04', { status: 'PENDING' }),
        expense(99999n, 'food', '2026-11-30'),
      ],
    });
    const food = plan.items.find((i) => i.category.id === 'food')!;
    expect(food).toMatchObject({
      spent: 38424n,
      remaining: 51576n,
      // 515,76 over the 28 days left.
      perDay: 1842n,
      status: 'OK',
    });
    expect(plan.totals).toMatchObject({
      limit: 168500n,
      spent: 77124n,
      remaining: 91376n,
      perDay: 3263n,
    });
    // Scheduled (pending) charges are not spent yet.
    expect(plan.items.find((i) => i.category.id === 'subs')!.spent).toBe(0n);
    expect(plan.attention.map((i) => i.category.id)).toEqual(['fun']);
    expect(plan.attention[0]).toMatchObject({
      status: 'WARNING',
      usedBps: 9675,
    });
  });

  it('colours six months of history, leaving untracked months blank', () => {
    const plan = budgetPlan({
      month: '2026-12',
      today: '2026-12-04',
      budgets: [budgets[1]],
      entries: [
        expense(45000n, 'fun', '2026-10-10'),
        expense(10000n, 'fun', '2026-11-10'),
        expense(33000n, 'fun', '2026-12-01'),
      ],
    });
    expect(plan.history.months).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(plan.history.rows[0].cells.map((c) => c.status)).toEqual([
      null,
      null,
      null,
      'OVER',
      'OK',
      'WARNING',
    ]);
  });

  it('works for a month without data or budgets', () => {
    const empty = budgetPlan({
      month: '2026-12',
      today: '2026-12-04',
      budgets: [],
      entries: [],
    });
    expect(empty.items).toEqual([]);
    expect(empty.totals).toMatchObject({ limit: 0n, spent: 0n, perDay: 0n });
    const noEntries = budgetPlan({
      month: '2026-12',
      today: '2026-12-04',
      budgets,
      entries: [],
    });
    expect(noEntries.totals.perDay).toBe(6017n);
    expect(
      noEntries.history.rows[0].cells.every((c) => c.status === null),
    ).toBe(true);
  });
});
