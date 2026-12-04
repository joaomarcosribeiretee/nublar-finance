import type { LedgerEntry } from '../ledger/ledger';
import {
  cardsOverview,
  type InstallmentRow,
  type OverviewCard,
} from './cards-overview';

const TODAY = '2026-12-04';
const MONTH = '2026-12';

// Closes on the 2nd, due on the 13th: on Dec 4 the December invoice is
// closed and unpaid, and new purchases go to January.
const alfa: OverviewCard = {
  id: 'alfa',
  name: 'Alfa',
  limit: 500000n,
  closingDay: 2,
  dueDay: 13,
};
const zeta: OverviewCard = {
  ...alfa,
  id: 'zeta',
  name: 'Zeta',
  limit: 200000n,
};

function charge(
  fields: Partial<LedgerEntry> & { amount: bigint },
): LedgerEntry {
  return {
    type: 'EXPENSE',
    accountId: null,
    destinationAccountId: null,
    date: '2026-11-20',
    cardId: 'alfa',
    ...fields,
  };
}

// A purchase in 3 × 100,00 (Nov–Jan) and one in 4 × 250,00 (Jan–Apr).
const installments: InstallmentRow[] = [
  ...['2026-11', '2026-12', '2027-01'].map((invoiceMonth, i) => ({
    cardId: 'alfa',
    purchaseId: 'tv',
    recurringRuleId: null,
    description: 'TV',
    amount: 10000n,
    invoiceMonth,
    installmentNumber: i + 1,
    installmentCount: 3,
  })),
  ...['2027-01', '2027-02', '2027-03', '2027-04'].map((invoiceMonth, i) => ({
    cardId: 'alfa',
    purchaseId: 'phone',
    recurringRuleId: null,
    description: 'Celular',
    amount: 25000n,
    invoiceMonth,
    installmentNumber: i + 1,
    installmentCount: 4,
  })),
  // A third-party card is not in the list of cards: its rows stay out.
  {
    cardId: 'dad',
    purchaseId: 'dad',
    recurringRuleId: null,
    description: 'Compra do titular',
    amount: 99999n,
    invoiceMonth: '2027-01',
    installmentNumber: 1,
    installmentCount: 2,
  },
];

const entries: LedgerEntry[] = [
  // November: paid in full.
  charge({ invoiceMonth: '2026-11', amount: 30000n }),
  {
    type: 'CARD_PAYMENT',
    accountId: 'acc',
    destinationAccountId: null,
    cardId: 'alfa',
    invoiceMonth: '2026-11',
    amount: 40000n,
    date: '2026-11-13',
  },
  // December: a purchase, a scheduled subscription and installments.
  charge({ invoiceMonth: '2026-12', amount: 20000n }),
  charge({
    invoiceMonth: '2026-12',
    amount: 2990n,
    status: 'PENDING',
    recurring: true,
  }),
  // January (open): a purchase from today and the next subscription.
  charge({ invoiceMonth: '2027-01', amount: 5000n, date: TODAY }),
  charge({
    invoiceMonth: '2027-01',
    amount: 2990n,
    status: 'PENDING',
    recurring: true,
  }),
  // Canceled charges never count.
  charge({ invoiceMonth: '2026-12', amount: 7777n, status: 'CANCELED' }),
  ...installments
    .filter((row) => row.cardId === 'alfa')
    .map((row) =>
      charge({
        invoiceMonth: row.invoiceMonth,
        amount: row.amount,
        installmentCount: row.installmentCount,
      }),
    ),
];

function run() {
  return cardsOverview({
    month: MONTH,
    today: TODAY,
    cards: [zeta, alfa],
    entries,
    installments,
  });
}

describe('cards overview', () => {
  it('uses the limit now and once the scheduled charges land', () => {
    const [card] = run().cards;

    // Dec 20000 + 10000, Jan 5000 + 10000 + 25000, Feb–Apr 3 × 25000.
    expect(card).toMatchObject({
      id: 'alfa',
      used: 145000n,
      usedBps: 2900,
      // Plus the two scheduled subscriptions up to the open invoice.
      forecast: 150980n,
      forecastBps: 3019,
    });
  });

  it('breaks down the invoice at hand: the closed, unpaid one', () => {
    const [card] = run().cards;

    expect(card.next).toEqual({
      month: '2026-12',
      closingDate: '2026-12-02',
      dueDate: '2026-12-13',
      confirmed: 20000n,
      scheduled: 2990n,
      installments: 10000n,
      total: 32990n,
    });
  });

  it('draws twelve invoices per card', () => {
    const [card, empty] = run().cards;

    expect(card.history).toHaveLength(12);
    expect(card.history[0].month).toBe('2026-01');
    expect(card.history.slice(-2)).toEqual([
      { month: '2026-11', total: 40000n },
      { month: '2026-12', total: 32990n },
    ]);
    expect(empty.history.every((point) => point.total === 0n)).toBe(true);
    expect(empty.next.month).toBe('2027-01');
  });

  it('shows the installments already on the coming invoices', () => {
    const result = run();

    expect(result.committed).toEqual([
      { month: '2027-01', amount: 35000n },
      { month: '2027-02', amount: 25000n },
      { month: '2027-03', amount: 25000n },
      { month: '2027-04', amount: 25000n },
      { month: '2027-05', amount: 0n },
      { month: '2027-06', amount: 0n },
    ]);
    expect(result.plans).toEqual([
      expect.objectContaining({
        description: 'TV',
        card: { id: 'alfa', name: 'Alfa' },
        installment: 10000n,
        count: 3,
        nextNumber: 3,
        left: 1,
        leftTotal: 10000n,
        endMonth: '2027-01',
      }),
      expect.objectContaining({
        description: 'Celular',
        nextNumber: 1,
        left: 4,
        leftTotal: 100000n,
        endMonth: '2027-04',
      }),
    ]);
    expect(result.totals).toEqual({
      limit: 700000n,
      used: 145000n,
      forecast: 150980n,
    });
  });

  it('works without cards or data', () => {
    const result = cardsOverview({
      month: MONTH,
      today: TODAY,
      cards: [],
      entries: [],
      installments: [],
    });

    expect(result.cards).toEqual([]);
    expect(result.plans).toEqual([]);
    expect(result.committed.every((point) => point.amount === 0n)).toBe(true);
    expect(result.totals).toEqual({ limit: 0n, used: 0n, forecast: 0n });
  });
});
