import { dayOf } from '../ledger/cards';
import { competenceMonth } from '../ledger/ledger';
import { shiftMonth } from '../ledger/month';

export const TOP_EXPENSES = 10;
export const TOP_MERCHANTS = 8;
export const TREND_MONTHS = 6;
export const TOP_TRENDS = 8;

/** One expense as stored: what the screens of this block need from it. */
export type SpendingRow = {
  id: string;
  type: string;
  status: string;
  description: string;
  amount: bigint;
  date: string;
  cardId: string | null;
  invoiceMonth: string | null;
  categoryId: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
};

/** Merchants that show up under many spellings on statements. */
const KNOWN_MERCHANTS: [RegExp, string][] = [
  [/^(IFD\b|IFOOD|IFD\*)/, 'iFood'],
  [/^(UBER\s*\*?\s*EATS)/, 'Uber Eats'],
  [/^(UBER\b|UBR\*)/, 'Uber'],
  [/^(99\s*(APP|POP|TAXI|\*)|99$)/, '99'],
  [/^(AMAZON|AMZN)/, 'Amazon'],
  [/^(MERCADO\s*LIVRE|MERCADOLIVRE|MELI\b)/, 'Mercado Livre'],
  [/^(RAPPI)/, 'Rappi'],
  [/^(NETFLIX)/, 'Netflix'],
  [/^(SPOTIFY)/, 'Spotify'],
  [/^(APPLE\.COM|APPLE\s)/, 'Apple'],
  [/^(GOOGLE)/, 'Google'],
];

/** Payment processors that prefix the merchant name: "PAG*LOJA", "MP *LOJA". */
const PROCESSOR_PREFIX =
  /^(PAG|PG|MP|EC|SUMUP|PAGSEGURO|STONE|CIELO|GETNET|EBANX|PICPAY|PP)\s*\*\s*/;

/** Words kept lowercase inside a name: "Loja de Roupas". */
const CONNECTORS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .split(' ')
    .map((word, index) =>
      index > 0 && CONNECTORS.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

function clean(text: string): string {
  return (
    text
      .replace(PROCESSOR_PREFIX, '')
      // Installment and reference suffixes: "2/6", "PARC 02/06", "#123".
      .replace(/\s+(PARC(ELA)?\s*)?\d{1,2}\s*\/\s*\d{1,2}$/, '')
      .replace(/\s*[#*]\s*\d+$/, '')
      .replace(/\s+\d+$/, '')
      .replace(/[*]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * The merchant behind a statement description, so "IFD*PIZZARIA X" and
 * "IFOOD *MERCADO" both count as iFood and "Posto Shell 2/3" as "Posto
 * Shell". `key` groups (no accents or case), `name` is shown. Null when
 * there is nothing to group by.
 */
export function merchantOf(
  description: string,
): { key: string; name: string } | null {
  const upper = description.toUpperCase().trim();
  const plain = upper.normalize('NFD').replace(/\p{M}/gu, '');
  if (!plain) return null;
  for (const [pattern, name] of KNOWN_MERCHANTS) {
    if (pattern.test(plain)) return { key: name.toUpperCase(), name };
  }
  const key = clean(plain);
  return key ? { key, name: titleCase(clean(upper.normalize('NFC'))) } : null;
}

function isSpent(row: SpendingRow): boolean {
  return row.type === 'EXPENSE' && row.status === 'POSTED';
}

function competence(row: SpendingRow): string {
  return competenceMonth({
    type: row.type as 'EXPENSE',
    accountId: null,
    destinationAccountId: null,
    amount: row.amount,
    date: row.date,
    cardId: row.cardId,
    invoiceMonth: row.invoiceMonth,
  });
}

function byAmountDesc<T extends { amount: bigint }>(a: T, b: T): number {
  return a.amount === b.amount ? 0 : a.amount > b.amount ? -1 : 1;
}

/**
 * Block "Para onde o dinheiro foi". Totals follow the month the money
 * counts in (card charges by invoice, decision 0004). The day views follow
 * the day of the purchase instead, so a later installment of an old
 * purchase does not paint a day the user spent nothing.
 */
export function spending(input: {
  month: string;
  rows: SpendingRow[];
  categories: Map<string, string>;
}) {
  const { month, categories } = input;
  const rows = input.rows.filter(isSpent);
  const name = (id: string | null) => (id ? (categories.get(id) ?? '') : '');
  const inMonth = rows.filter((row) => competence(row) === month);
  const total = inMonth.reduce((sum, row) => sum + row.amount, 0n);

  const top = [...inMonth]
    .filter((row) => row.amount > 0n)
    .sort(byAmountDesc)
    .slice(0, TOP_EXPENSES)
    .map((row) => ({
      id: row.id,
      description: row.description,
      amount: row.amount,
      date: row.date,
      onCard: row.cardId !== null,
      installment:
        row.installmentCount && row.installmentCount > 1
          ? { number: row.installmentNumber ?? 1, count: row.installmentCount }
          : null,
      category: row.categoryId
        ? { id: row.categoryId, name: name(row.categoryId) }
        : null,
    }));

  const merchants = new Map<
    string,
    { name: string; amount: bigint; count: number }
  >();
  for (const row of inMonth) {
    const merchant = merchantOf(row.description);
    if (!merchant) continue;
    const group = merchants.get(merchant.key) ?? {
      name: merchant.name,
      amount: 0n,
      count: 0,
    };
    group.amount += row.amount;
    group.count += 1;
    merchants.set(merchant.key, group);
  }

  // Trend: six months per category against the three months before this one.
  let firstMonth = month;
  for (const row of rows) {
    const m = competence(row);
    if (m < firstMonth) firstMonth = m;
  }
  const months = Array.from({ length: TREND_MONTHS }, (_, i) =>
    shiftMonth(month, i - (TREND_MONTHS - 1)),
  );
  const perCategory = new Map<string, Map<string, bigint>>();
  for (const row of rows) {
    const m = competence(row);
    if (m < months[0] || m > month) continue;
    const key = row.categoryId ?? '';
    const series = perCategory.get(key) ?? new Map<string, bigint>();
    series.set(m, (series.get(m) ?? 0n) + row.amount);
    perCategory.set(key, series);
  }
  const baseline = [1, 2, 3]
    .map((back) => shiftMonth(month, -back))
    .filter((m) => m >= firstMonth);
  const trends = [...perCategory.entries()]
    .map(([id, series]) => {
      const amount = series.get(month) ?? 0n;
      const average =
        baseline.length > 0
          ? baseline.reduce((sum, m) => sum + (series.get(m) ?? 0n), 0n) /
            BigInt(baseline.length)
          : null;
      return {
        category: id ? { id, name: name(id) } : null,
        amount,
        average,
        changeBps:
          average !== null && average > 0n
            ? Number(((amount - average) * 10000n) / average)
            : null,
        series: months.map((m) => ({
          month: m,
          amount: m >= firstMonth ? (series.get(m) ?? 0n) : null,
        })),
      };
    })
    // Categories spent on this month; one not billed yet is not a drop.
    .filter((trend) => trend.amount > 0n)
    .sort(byAmountDesc)
    .slice(0, TOP_TRENDS);

  // Day views: by purchase date, each purchase once (its first installment).
  const lastDay = Number(dayOf(month, 31).slice(8, 10));
  const days = Array.from({ length: lastDay }, (_, i) => ({
    date: dayOf(month, i + 1),
    amount: 0n,
    count: 0,
  }));
  for (const row of rows) {
    if (row.date.slice(0, 7) !== month) continue;
    if ((row.installmentNumber ?? 1) > 1) continue;
    const day = days[Number(row.date.slice(8, 10)) - 1];
    day.amount += row.amount;
    day.count += 1;
  }
  const top3 = [...days].sort(byAmountDesc)[0]?.amount ?? 0n;
  const spentDays = days.filter((day) => day.amount > 0n);
  const dailyAverage =
    spentDays.length > 0
      ? spentDays.reduce((sum, day) => sum + day.amount, 0n) /
        BigInt(spentDays.length)
      : 0n;
  const weekdays = Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    amount: 0n,
    count: 0,
    days: 0,
  }));
  for (const day of days) {
    const weekday = new Date(`${day.date}T12:00:00Z`).getUTCDay();
    weekdays[weekday].amount += day.amount;
    weekdays[weekday].count += day.count;
    weekdays[weekday].days += 1;
  }

  return {
    month,
    total,
    count: inMonth.length,
    top,
    merchants: [...merchants.values()]
      .sort(byAmountDesc)
      .slice(0, TOP_MERCHANTS),
    trends: { months, items: trends },
    calendar: {
      dailyAverage,
      max: top3,
      days: days.map((day) => ({
        ...day,
        // 0 = nothing, 1–4 by share of the busiest day; "high" is at least
        // twice the average spending day.
        level:
          day.amount <= 0n || top3 <= 0n
            ? 0
            : Number((day.amount * 4n + top3 - 1n) / top3),
        high: day.amount > 0n && day.amount >= dailyAverage * 2n,
      })),
    },
    weekdays,
  };
}
