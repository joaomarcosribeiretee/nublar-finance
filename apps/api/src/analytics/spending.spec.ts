import { merchantOf, spending, type SpendingRow } from './spending';

const MONTH = '2026-12';
let seq = 0;

function row(fields: Partial<SpendingRow> & { amount: bigint }): SpendingRow {
  return {
    id: `t${++seq}`,
    type: 'EXPENSE',
    status: 'POSTED',
    description: '',
    date: '2026-12-01',
    cardId: null,
    invoiceMonth: null,
    categoryId: null,
    installmentNumber: null,
    installmentCount: null,
    ...fields,
  };
}

const rows: SpendingRow[] = [
  // Bought in November, billed on the December invoice: counts in December.
  row({
    description: 'IFD*PIZZARIA BOA',
    amount: 5000n,
    date: '2026-11-25',
    cardId: 'card',
    invoiceMonth: MONTH,
    categoryId: 'fun',
  }),
  row({
    description: 'IFOOD *MERCADO',
    amount: 3000n,
    date: '2026-12-05',
    categoryId: 'fun',
  }),
  row({
    description: 'PAG*Posto Shell',
    amount: 20000n,
    date: '2026-12-05',
    categoryId: 'fuel',
  }),
  row({
    description: 'Posto Shell',
    amount: 15000n,
    date: '2026-12-12',
    categoryId: 'fuel',
  }),
  // Second installment of an old purchase: in the total, not on a day.
  row({
    description: 'Televisão 2/3',
    amount: 10000n,
    date: '2026-10-10',
    cardId: 'card',
    invoiceMonth: MONTH,
    categoryId: 'parc',
    installmentNumber: 2,
    installmentCount: 3,
  }),
  row({ description: 'Aluguel', amount: 150000n, categoryId: 'home' }),
  row({
    description: 'Mercado',
    amount: 25000n,
    date: '2026-12-03',
    categoryId: 'food',
  }),
  // Bought today in 4×: the first installment is on January's invoice, but
  // the purchase happened on Dec 8.
  row({
    description: 'Celular 1/4',
    amount: 25000n,
    date: '2026-12-08',
    cardId: 'card',
    invoiceMonth: '2027-01',
    categoryId: 'parc',
    installmentNumber: 1,
    installmentCount: 4,
  }),
  // Not money spent.
  row({ amount: 99999n, date: '2026-12-03', status: 'PENDING' }),
  row({ amount: 88888n, date: '2026-12-03', status: 'CANCELED' }),
  row({ type: 'INCOME', amount: 430000n, date: '2026-12-10' }),
  // Food over the three months before: average 200,00.
  row({ amount: 30000n, date: '2026-09-10', categoryId: 'food' }),
  row({ amount: 20000n, date: '2026-10-10', categoryId: 'food' }),
  row({ amount: 10000n, date: '2026-11-10', categoryId: 'food' }),
];

const categories = new Map([
  ['food', 'Mercado'],
  ['fun', 'Lazer'],
  ['fuel', 'Combustível'],
  ['home', 'Moradia'],
  ['parc', 'Parcelas'],
]);

const result = spending({ month: MONTH, rows, categories });

describe('merchantOf', () => {
  it.each([
    ['IFD*PIZZARIA BOA', 'iFood'],
    ['IFOOD *MERCADO', 'iFood'],
    ['UBER *TRIP', 'Uber'],
    ['Uberlândia Pneus', 'Uberlândia Pneus'],
    ['PAG*Posto Shell', 'Posto Shell'],
    ['POSTO SHELL 2/3', 'Posto Shell'],
    ['Loja Ótima PARC 02/06', 'Loja Ótima'],
    ['MP *PADARIA #1234', 'Padaria'],
    ['LOJA DE ROUPAS', 'Loja de Roupas'],
  ])('%s → %s', (description, name) => {
    expect(merchantOf(description)?.name).toBe(name);
  });

  it('groups regardless of accents and case', () => {
    expect(merchantOf('Padaria São João')?.key).toBe(
      merchantOf('PADARIA SAO JOAO')?.key,
    );
    expect(merchantOf('   ')).toBeNull();
  });
});

describe('spending', () => {
  it('totals the month by competence: card charges by invoice', () => {
    expect(result.total).toBe(228000n);
    expect(result.count).toBe(7);
  });

  it('lists the biggest expenses of the month', () => {
    expect(result.top.map((item) => [item.description, item.amount])).toEqual([
      ['Aluguel', 150000n],
      ['Mercado', 25000n],
      ['PAG*Posto Shell', 20000n],
      ['Posto Shell', 15000n],
      ['Televisão 2/3', 10000n],
      ['IFD*PIZZARIA BOA', 5000n],
      ['IFOOD *MERCADO', 3000n],
    ]);
    expect(result.top[4]).toMatchObject({
      onCard: true,
      installment: { number: 2, count: 3 },
      category: { id: 'parc', name: 'Parcelas' },
    });
  });

  it('groups where the money went by merchant', () => {
    expect(result.merchants).toEqual([
      { name: 'Aluguel', amount: 150000n, count: 1 },
      { name: 'Posto Shell', amount: 35000n, count: 2 },
      { name: 'Mercado', amount: 25000n, count: 1 },
      { name: 'Televisão', amount: 10000n, count: 1 },
      { name: 'iFood', amount: 8000n, count: 2 },
    ]);
  });

  it('compares each category with the three months before', () => {
    const food = result.trends.items.find((t) => t.category?.id === 'food')!;
    expect(food).toMatchObject({
      amount: 25000n,
      average: 20000n,
      changeBps: 2500,
    });
    expect(food.series.map((point) => point.amount)).toEqual([
      null,
      null,
      30000n,
      20000n,
      10000n,
      25000n,
    ]);
    expect(result.trends.months[0]).toBe('2026-07');
  });

  it('paints each day by the purchases made on it', () => {
    const day = (n: number) => result.calendar.days[n - 1];
    expect(result.calendar.days).toHaveLength(31);
    expect(day(1)).toMatchObject({ amount: 150000n, level: 4, high: true });
    expect(day(3)).toMatchObject({ amount: 25000n, level: 1, high: false });
    expect(day(5)).toMatchObject({ amount: 23000n, count: 2 });
    // The new purchase in 4× shows on the day it was made.
    expect(day(8)).toMatchObject({ amount: 25000n, count: 1 });
    expect(day(2)).toMatchObject({ amount: 0n, level: 0, high: false });
    expect(result.calendar.dailyAverage).toBe(47600n);
  });

  it('adds the days up by weekday', () => {
    const [sun, , tue, , thu, , sat] = result.weekdays;
    expect(tue).toMatchObject({ amount: 175000n, count: 2, days: 5 });
    expect(thu).toMatchObject({ amount: 25000n, count: 1, days: 5 });
    expect(sat).toMatchObject({ amount: 38000n, count: 3, days: 4 });
    expect(sun).toMatchObject({ amount: 0n, count: 0 });
  });

  it('works for a month without data', () => {
    const empty = spending({ month: MONTH, rows: [], categories });
    expect(empty).toMatchObject({
      total: 0n,
      count: 0,
      top: [],
      merchants: [],
      trends: { items: [] },
      calendar: { dailyAverage: 0n, max: 0n },
    });
    expect(empty.calendar.days.every((d) => d.level === 0)).toBe(true);
  });
});
