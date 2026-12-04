import type { LedgerEntry } from '../ledger/ledger';
import { subscriptions, type SubscriptionRule } from './subscriptions';

const MONTH = '2026-12';

function rule(
  id: string,
  fields: Partial<SubscriptionRule> & { amount: bigint },
): SubscriptionRule {
  return {
    id,
    type: 'EXPENSE',
    description: id,
    categoryId: 'subs',
    cardId: 'card',
    dayOfMonth: 10,
    startMonth: '2026-01',
    endMonth: null,
    installments: null,
    ...fields,
  };
}

const rules: SubscriptionRule[] = [
  rule('salary', {
    type: 'INCOME',
    cardId: null,
    categoryId: 'salary',
    amount: 430000n,
  }),
  rule('rent', { cardId: null, categoryId: 'home', amount: 150000n }),
  rule('streaming', { amount: 2990n }),
  // Charged in dollars: November cost 110,00, December 116,60 with IOF.
  rule('ai', { amount: 11000n }),
  rule('music', { amount: 4990n, startMonth: MONTH }),
  // Skipped this month.
  rule('gym', { amount: 17900n }),
  // An installment plan is a debt, not a subscription.
  rule('tv', { amount: 30000n, installments: 3, startMonth: '2026-11' }),
  // Ended last month.
  rule('old', { amount: 1990n, endMonth: '2026-11' }),
];

const rows = [
  {
    recurringRuleId: 'salary',
    occurrence: MONTH,
    status: 'PENDING',
    amount: 430000n,
  },
  {
    recurringRuleId: 'ai',
    occurrence: '2026-11',
    status: 'POSTED',
    amount: 11000n,
  },
  {
    recurringRuleId: 'ai',
    occurrence: MONTH,
    status: 'PENDING',
    amount: 11660n,
  },
  {
    recurringRuleId: 'gym',
    occurrence: MONTH,
    status: 'CANCELED',
    amount: 17900n,
  },
];

const entries: LedgerEntry[] = [
  // A side job paid this month counts as income; the salary row is pending
  // but comes from its rule.
  {
    type: 'INCOME',
    accountId: 'acc',
    destinationAccountId: null,
    amount: 50000n,
    date: '2026-12-01',
  },
  {
    type: 'INCOME',
    accountId: 'acc',
    destinationAccountId: null,
    amount: 430000n,
    date: '2026-12-10',
    status: 'PENDING',
    recurring: true,
  },
  // Last month's income does not count.
  {
    type: 'INCOME',
    accountId: 'acc',
    destinationAccountId: null,
    amount: 99900n,
    date: '2026-11-20',
  },
];

const categories = new Map([
  ['subs', 'Assinaturas'],
  ['home', 'Moradia'],
]);

describe('subscriptions', () => {
  it('matches the month rules and occurrences', () => {
    const result = subscriptions({
      month: MONTH,
      rules,
      rows,
      entries,
      categories,
    });

    expect(result.items.map((item) => [item.id, item.amount])).toEqual([
      ['rent', 150000n],
      ['ai', 11660n],
      ['music', 4990n],
      ['streaming', 2990n],
    ]);
    expect(result.total).toBe(169640n);
    expect(result.yearly).toBe(2035680n);
    expect(result.income).toBe(480000n);
    // 169640 / 480000 = 35,34%
    expect(result.incomeBps).toBe(3534);
    expect(result.count).toBe(4);
    expect(result.items[0]).toMatchObject({
      category: { id: 'home', name: 'Moradia' },
      onCard: false,
      yearly: 1800000n,
    });
  });

  it('flags a charge that went up against last month', () => {
    const result = subscriptions({
      month: MONTH,
      rules,
      rows,
      entries,
      categories,
    });
    const ai = result.items.find((item) => item.id === 'ai')!;

    expect(ai).toMatchObject({
      previous: 11000n,
      increase: 660n,
      increaseBps: 600,
    });
    expect(result.increases).toEqual(['ai']);
    expect(result.items.find((i) => i.id === 'streaming')).toMatchObject({
      previous: 2990n,
      increase: null,
    });
  });

  it('lists what started this month', () => {
    const result = subscriptions({
      month: MONTH,
      rules,
      rows,
      entries,
      categories,
    });

    expect(result.added).toEqual(['music']);
    expect(result.items.find((i) => i.id === 'music')).toMatchObject({
      previous: null,
      increase: null,
      isNew: true,
    });
  });

  it('works for a month without data', () => {
    const result = subscriptions({
      month: MONTH,
      rules: [],
      rows: [],
      entries: [],
      categories: new Map(),
    });

    expect(result).toMatchObject({
      total: 0n,
      income: 0n,
      incomeBps: null,
      count: 0,
      items: [],
      increases: [],
      added: [],
    });
  });
});
