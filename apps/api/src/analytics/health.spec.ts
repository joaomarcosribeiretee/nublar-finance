import type { LedgerEntry } from '../ledger/ledger';
import { financialHealth } from './health';
import type { SubscriptionRule } from './subscriptions';

const MONTH = '2026-12';

function rule(
  id: string,
  fields: Partial<SubscriptionRule> & { amount: bigint },
): SubscriptionRule {
  return {
    id,
    type: 'EXPENSE',
    description: id,
    categoryId: 'cat',
    cardId: null,
    dayOfMonth: 10,
    startMonth: '2026-01',
    endMonth: null,
    installments: null,
    ...fields,
  };
}

function entry(fields: Partial<LedgerEntry> & { amount: bigint }): LedgerEntry {
  return {
    type: 'EXPENSE',
    accountId: 'acc',
    destinationAccountId: null,
    date: '2026-12-05',
    ...fields,
  };
}

const rules = [
  rule('salary', { type: 'INCOME', amount: 430000n }),
  rule('rent', { amount: 150000n }),
  rule('streaming', { cardId: 'card', amount: 2990n }),
];

const rows = [
  {
    recurringRuleId: 'salary',
    occurrence: MONTH,
    status: 'PENDING',
    amount: 430000n,
  },
  {
    recurringRuleId: 'rent',
    occurrence: MONTH,
    status: 'POSTED',
    amount: 150000n,
  },
  {
    recurringRuleId: 'streaming',
    occurrence: MONTH,
    status: 'PENDING',
    amount: 2990n,
  },
];

const card = { accountId: null, cardId: 'card' };

const entries: LedgerEntry[] = [
  // Salary still to come in, a side job already paid.
  entry({
    type: 'INCOME',
    amount: 430000n,
    date: '2026-12-10',
    status: 'PENDING',
    recurring: true,
  }),
  entry({ type: 'INCOME', amount: 50000n, date: '2026-12-01' }),
  // Rent paid, streaming scheduled on the December invoice.
  entry({ amount: 150000n, recurring: true }),
  entry({
    ...card,
    amount: 2990n,
    invoiceMonth: MONTH,
    status: 'PENDING',
    recurring: true,
  }),
  // Installments: one on the card, one booklet still to pay.
  entry({ ...card, amount: 10000n, invoiceMonth: MONTH, installmentCount: 3 }),
  entry({
    amount: 20000n,
    date: '2026-12-20',
    status: 'PENDING',
    installmentCount: 10,
  }),
  // A card purchase on this invoice and one on January's.
  entry({ ...card, amount: 30000n, invoiceMonth: MONTH }),
  entry({
    ...card,
    amount: 40000n,
    invoiceMonth: '2027-01',
    date: '2026-12-04',
  }),
  // Canceled: never counts.
  entry({ amount: 9999n, status: 'CANCELED' }),
];

describe('financial health', () => {
  const health = financialHealth({ month: MONTH, entries, rules, rows });

  it('divides fixed bills, subscriptions and installments by the income', () => {
    expect(health.commitment).toEqual({
      income: 480000n,
      fixed: 152990n,
      installments: 30000n,
      total: 182990n,
      // 182990 / 480000 = 38,12%
      bps: 3812,
    });
  });

  it('forecasts the result: in − out − still to go out', () => {
    expect(health.result).toEqual({
      received: 50000n,
      spent: 190000n,
      toLeave: 22990n,
      toReceive: 430000n,
      value: -162990n,
      expected: 267010n,
    });
  });

  it('turns the expected result into a savings rate', () => {
    expect(health.savings).toEqual({
      income: 480000n,
      saved: 267010n,
      bps: 5562,
    });
    expect(health.hasData).toBe(true);
  });

  it('works for a month without data', () => {
    const empty = financialHealth({
      month: MONTH,
      entries: [],
      rules: [],
      rows: [],
    });
    expect(empty).toMatchObject({
      commitment: { total: 0n, bps: null },
      result: { value: 0n, expected: 0n },
      savings: { bps: null },
      hasData: false,
    });
  });
});
