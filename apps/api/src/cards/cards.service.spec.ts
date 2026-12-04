import type { LedgerEntry } from '../ledger/ledger';
import { describePanel, installmentRows } from './cards.service';

describe('installmentRows', () => {
  const card = {
    id: 'card',
    name: 'Nubank',
    limit: 500000n,
    closingDay: 3,
    dueDay: 10,
    paymentAccountId: null,
    institutionId: null,
    ownership: 'OWN' as const,
    ownerName: '',
    monthlyCap: null,
  };

  it('bills one installment per consecutive invoice', () => {
    const rows = installmentRows('user', 'purchase', card, {
      cardId: 'card',
      categoryId: 'tech',
      amount: 10000n,
      installments: 3,
      date: '2026-10-20',
    });

    expect(
      rows.map((row) => [row.installmentNumber, row.invoiceMonth, row.amount]),
    ).toEqual([
      [1, '2026-11', 3334n],
      [2, '2026-12', 3333n],
      [3, '2027-01', 3333n],
    ]);
    expect(rows.every((row) => row.accountId === null)).toBe(true);
  });
});

describe('describePanel (third-party card)', () => {
  const card = {
    id: 'dad',
    name: 'Cartão do pai',
    limit: 500000n,
    closingDay: 2,
    dueDay: 13,
    paymentAccountId: null,
    institutionId: null,
    ownership: 'THIRD_PARTY' as const,
    ownerName: 'Pai',
    monthlyCap: 50000n,
  };
  const charge = (
    invoiceMonth: string,
    amount: bigint,
    categoryId = 'food',
    status: LedgerEntry['status'] = 'POSTED',
  ): LedgerEntry => ({
    type: 'EXPENSE',
    accountId: null,
    destinationAccountId: null,
    cardId: 'dad',
    invoiceMonth,
    categoryId,
    amount,
    status,
    date: '2026-11-10',
  });
  const categories = [
    { id: 'food', name: 'Mercado' },
    { id: 'fun', name: 'Lazer' },
  ];

  it('compares the invoice with the cap, scheduled charges included', () => {
    const panel = describePanel(
      card,
      '2026-12',
      [
        charge('2026-12', 30000n),
        charge('2026-12', 12000n, 'fun', 'PENDING'),
        charge('2026-11', 99999n),
        { ...charge('2026-12', 77777n), cardId: 'other' },
      ],
      categories,
    );
    expect(panel).toMatchObject({
      spent: '42000',
      cap: '50000',
      remaining: '8000',
      usedBps: 8400,
      status: 'WARNING',
    });
    expect(panel.categories).toEqual([
      { categoryId: 'food', name: 'Mercado', amount: '30000' },
      { categoryId: 'fun', name: 'Lazer', amount: '12000' },
    ]);
  });

  it('goes over the cap and keeps six months of history', () => {
    const panel = describePanel(
      card,
      '2026-12',
      [charge('2026-12', 60000n), charge('2026-08', 1000n)],
      categories,
    );
    expect(panel.status).toBe('OVER');
    expect(panel.remaining).toBe('-10000');
    expect(panel.history).toEqual([
      { month: '2026-07', spent: '0' },
      { month: '2026-08', spent: '1000' },
      { month: '2026-09', spent: '0' },
      { month: '2026-10', spent: '0' },
      { month: '2026-11', spent: '0' },
      { month: '2026-12', spent: '60000' },
    ]);
  });

  it('has no cap status when no cap was set', () => {
    const panel = describePanel(
      { ...card, monthlyCap: null },
      '2026-12',
      [charge('2026-12', 1000n)],
      categories,
    );
    expect(panel).toMatchObject({ cap: null, remaining: null, status: null });
  });
});
