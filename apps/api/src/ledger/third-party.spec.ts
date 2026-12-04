import { AccountsService } from '../accounts/accounts.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { describePanel } from '../cards/cards.service';
import { thisMonth, today } from '../common/today';
import { InstitutionsService } from '../institutions/institutions.service';
import { BudgetsService } from '../planning/budgets.service';
import { PlanningService } from '../planning/planning.service';
import { TransactionsService } from '../transactions/transactions.service';
import { LedgerService } from './ledger.service';
import { shiftMonth } from './month';

/**
 * Charges on a third-party card must not move any number of the user's own
 * screens. Each screen runs against an in-memory database twice — without
 * and with a third-party card full of activity — and must answer the same.
 */

type Row = Record<string, unknown>;

const OPERATORS = ['not', 'in', 'lt', 'lte', 'gt', 'gte'];

const comparable = (value: unknown) =>
  value instanceof Date ? value.getTime() : value;

/** Enough of Prisma's `where` for the queries behind these screens. */
function matches(row: Row | null | undefined, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') {
      return (condition as Row[]).some((part) => matches(row, part));
    }
    if (key === 'AND') {
      return [condition].flat().every((part) => matches(row, part as Row));
    }
    const value = row?.[key];
    if (condition === null) {
      return value === null || value === undefined;
    }
    if (typeof condition !== 'object' || condition instanceof Date) {
      return comparable(value) === comparable(condition);
    }
    const ops = condition as Row;
    if (!Object.keys(ops).some((op) => OPERATORS.includes(op))) {
      // A relation filter, e.g. card: { ownership: 'OWN' }.
      return (
        value !== null && value !== undefined && matches(value as Row, ops)
      );
    }
    const v = comparable(value) as number | string;
    return Object.entries(ops).every(([op, target]) => {
      const t = comparable(target) as number | string;
      switch (op) {
        case 'not':
          return target === null
            ? value !== null && value !== undefined
            : v !== t;
        case 'in':
          return (target as unknown[]).includes(value);
        case 'lt':
          return v < t;
        case 'lte':
          return v <= t;
        case 'gt':
          return v > t;
        case 'gte':
          return v >= t;
        default:
          return true;
      }
    });
  });
}

function fakePrisma(tables: Record<string, Row[]>) {
  const rows = (name: string, args?: { where?: Row }) =>
    (tables[name] ?? []).filter((row) => matches(row, args?.where ?? {}));
  const model = (name: string) => ({
    findMany: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(rows(name, args)),
    ),
    findFirst: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(rows(name, args)[0] ?? null),
    ),
  });
  return {
    db: Object.fromEntries(
      [
        'transaction',
        'recurringRule',
        'creditCard',
        'account',
        'category',
        'budget',
        'investment',
        'institution',
      ].map((name) => [name, model(name)]),
    ),
  };
}

const USER = 'user';
const current = thisMonth();
const previous = shiftMonth(current, -1);
const next = shiftMonth(current, 1);
const day = (month: string, d: number) =>
  new Date(`${month}-${String(d).padStart(2, '0')}T00:00:00.000Z`);

const institution = { id: 'bb', name: 'Banco do Brasil', color: '#e6c200' };
const account = {
  id: 'acc',
  userId: USER,
  name: '',
  type: 'CHECKING',
  openingBalance: 100000n,
  institutionId: 'bb',
  institution,
};
const ownCard = {
  id: 'own-card',
  userId: USER,
  name: 'Ourocard',
  limit: 350000n,
  closingDay: 2,
  dueDay: 13,
  paymentAccountId: 'acc',
  institutionId: 'bb',
  ownership: 'OWN',
  ownerName: '',
  monthlyCap: null,
};
const dadCard = {
  ...ownCard,
  id: 'dad-card',
  name: 'Cartão do pai',
  paymentAccountId: null,
  ownership: 'THIRD_PARTY',
  ownerName: 'Pai',
  monthlyCap: 50000n,
};
const categories = [
  { id: 'food', userId: USER, name: 'Mercado', kind: 'EXPENSE' },
  { id: 'salary', userId: USER, name: 'Salário', kind: 'INCOME' },
];

let seq = 0;
function tx(fields: Row): Row {
  const cards: Row = { 'own-card': ownCard, 'dad-card': dadCard };
  const row: Row = {
    id: `tx-${++seq}`,
    userId: USER,
    accountId: null,
    destinationAccountId: null,
    cardId: null,
    invoiceMonth: null,
    purchaseId: null,
    installmentNumber: null,
    installmentCount: null,
    recurringRuleId: null,
    occurrence: null,
    investmentId: null,
    categoryId: null,
    currency: 'BRL',
    description: '',
    status: 'POSTED',
    createdAt: new Date(0),
    ...fields,
  };
  return {
    ...row,
    card: row.cardId ? cards[row.cardId as string] : null,
    account: row.accountId ? account : null,
    destinationAccount: null,
    category: categories.find((c) => c.id === row.categoryId) ?? null,
    investment: null,
    purchase: null,
  };
}

const ownRule = {
  id: 'rule-salary',
  userId: USER,
  type: 'INCOME',
  accountId: 'acc',
  cardId: null,
  card: null,
  installments: null,
  categoryId: 'salary',
  amount: 430000n,
  description: 'Salário',
  dayOfMonth: 28,
  startMonth: previous,
  endMonth: null,
};
const dadRule = {
  ...ownRule,
  id: 'rule-dad',
  type: 'EXPENSE',
  accountId: null,
  cardId: 'dad-card',
  card: dadCard,
  categoryId: 'food',
  amount: 9990n,
  description: 'Streaming no cartão do pai',
};

function ownData(): Record<string, Row[]> {
  seq = 0; // Same ids for the user's rows in both runs.
  return {
    account: [account],
    creditCard: [ownCard],
    category: categories,
    budget: [
      {
        id: 'budget',
        userId: USER,
        categoryId: 'food',
        amount: 90000n,
        category: categories[0],
      },
    ],
    investment: [],
    institution: [
      { ...institution, userId: USER, accounts: [account], cards: [ownCard] },
    ],
    recurringRule: [ownRule],
    transaction: [
      tx({
        type: 'INCOME',
        accountId: 'acc',
        categoryId: 'salary',
        amount: 430000n,
        date: day(previous, 28),
        recurringRuleId: 'rule-salary',
        occurrence: previous,
      }),
      tx({
        type: 'INCOME',
        accountId: 'acc',
        categoryId: 'salary',
        amount: 430000n,
        date: day(current, 28),
        recurringRuleId: 'rule-salary',
        occurrence: current,
        status:
          day(current, 28).toISOString().slice(0, 10) <= today()
            ? 'POSTED'
            : 'PENDING',
      }),
      tx({
        type: 'EXPENSE',
        cardId: 'own-card',
        invoiceMonth: current,
        categoryId: 'food',
        amount: 12000n,
        date: day(previous, 20),
      }),
      tx({
        type: 'EXPENSE',
        accountId: 'acc',
        categoryId: 'food',
        amount: 3000n,
        date: day(current, 1),
      }),
    ],
  };
}

/** Everything a third-party card can carry. */
function withDadCard(): Record<string, Row[]> {
  const data = ownData();
  return {
    ...data,
    creditCard: [...data.creditCard, dadCard],
    institution: [{ ...data.institution[0], cards: [ownCard, dadCard] }],
    recurringRule: [...data.recurringRule, dadRule],
    transaction: [
      ...data.transaction,
      // Purchase this invoice and installments on the next ones.
      tx({
        type: 'EXPENSE',
        cardId: 'dad-card',
        invoiceMonth: current,
        categoryId: 'food',
        amount: 25000n,
        date: day(previous, 25),
      }),
      ...[1, 2, 3].map((n) =>
        tx({
          type: 'EXPENSE',
          cardId: 'dad-card',
          invoiceMonth: shiftMonth(current, n - 1),
          categoryId: 'food',
          amount: 18050n,
          installmentNumber: n,
          installmentCount: 3,
          date: day(previous, 16),
        }),
      ),
      // Recurring charges, confirmed and scheduled.
      tx({
        type: 'EXPENSE',
        cardId: 'dad-card',
        invoiceMonth: current,
        categoryId: 'food',
        amount: 9990n,
        date: day(current, 13),
        recurringRuleId: 'rule-dad',
        occurrence: current,
      }),
      tx({
        type: 'EXPENSE',
        cardId: 'dad-card',
        invoiceMonth: next,
        categoryId: 'food',
        amount: 9990n,
        date: day(next, 13),
        recurringRuleId: 'rule-dad',
        occurrence: next,
        status: 'PENDING',
      }),
      // Last invoice paid by the holder: no account of the user moves.
      tx({
        type: 'EXPENSE',
        cardId: 'dad-card',
        invoiceMonth: previous,
        categoryId: 'food',
        amount: 40000n,
        date: day(previous, 1),
      }),
      tx({
        type: 'CARD_PAYMENT',
        cardId: 'dad-card',
        invoiceMonth: previous,
        amount: 40000n,
        date: day(previous, 13),
      }),
    ],
  };
}

function services(data: Record<string, Row[]>) {
  const prisma = fakePrisma(data) as never;
  const ledger = new LedgerService(prisma);
  const recurring = { materialize: jest.fn(), settle: jest.fn() } as never;
  return {
    analytics: new AnalyticsService(prisma, ledger),
    budgets: new BudgetsService(prisma, ledger, recurring),
    transactions: new TransactionsService(prisma, ledger, recurring),
    planning: new PlanningService(prisma, ledger, recurring),
    accounts: new AccountsService(prisma, ledger),
    institutions: new InstitutionsService(prisma, ledger),
  };
}

const screens: [
  string,
  (s: ReturnType<typeof services>) => Promise<unknown>,
][] = [
  [
    'Início (resumo do mês, faturas abertas, pendentes)',
    (s) => s.transactions.summary(USER, current),
  ],
  ['Início do mês seguinte', (s) => s.transactions.summary(USER, next)],
  [
    'Análises (fluxo, categorias, poupança, fixo/variável, compromissos)',
    (s) => s.analytics.overview(USER, undefined, '6'),
  ],
  ['Orçamentos do mês', (s) => s.budgets.list(USER, current)],
  ['Orçamentos do mês seguinte', (s) => s.budgets.list(USER, next)],
  ['Calendário e saldo previsto', (s) => s.planning.calendar(USER, current)],
  ['Calendário do mês seguinte', (s) => s.planning.calendar(USER, next)],
  ['Projeção', (s) => s.planning.projection(USER, '6')],
  ['Patrimônio: saldos das contas', (s) => s.accounts.list(USER)],
  [
    'Patrimônio: instituições e dívida de cartão',
    (s) => s.institutions.list(USER),
  ],
];

describe('third-party cards stay out of the user’s numbers', () => {
  it.each(screens)('%s', async (_name, run) => {
    const mine = await run(services(ownData()));
    const withDad = await run(services(withDadCard()));
    expect(withDad).toEqual(mine);
  });

  it('the fixture does move numbers when the card is the user’s own', async () => {
    // Guard against a vacuous test: the same card as OWN changes analytics.
    const data = withDadCard();
    const lent = { ...dadCard, ownership: 'OWN' };
    const asOwn = {
      ...data,
      creditCard: [ownCard, lent],
      recurringRule: [ownRule, { ...dadRule, card: lent }],
      transaction: data.transaction.map((row) =>
        row.cardId === 'dad-card' ? { ...row, card: lent } : row,
      ),
    };
    const mine = await services(ownData()).analytics.overview(
      USER,
      undefined,
      '6',
    );
    const owned = await services(asOwn).analytics.overview(
      USER,
      undefined,
      '6',
    );
    expect(owned.kpis).not.toEqual(mine.kpis);
  });

  it('only "Devolvi ao titular" counts as the user’s expense', async () => {
    const data = withDadCard();
    data.transaction.push(
      tx({
        type: 'EXPENSE',
        accountId: 'acc',
        categoryId: 'food',
        amount: 7000n,
        date: day(current, 2),
        description: 'Devolvido a Pai (Cartão do pai)',
      }),
    );
    const before = await services(ownData()).transactions.summary(
      USER,
      current,
    );
    const after = await services(data).transactions.summary(USER, current);
    expect(BigInt(after.expense) - BigInt(before.expense)).toBe(7000n);
    expect(BigInt(before.cash) - BigInt(after.cash)).toBe(7000n);
  });

  it('the card’s own invoice still sees its charges', async () => {
    const data = withDadCard();
    const ledger = new LedgerService(fakePrisma(data) as never);
    const entries = await ledger.entries(USER, 'all');
    const panel = describePanel(dadCard as never, current, entries, categories);
    // 250,00 + 180,50 (parcela 1/3) + 99,90 recorrente.
    expect(panel.spent).toBe('53040');
  });
});
