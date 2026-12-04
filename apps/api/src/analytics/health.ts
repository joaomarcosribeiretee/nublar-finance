import {
  competenceMonth,
  monthIncomeAndExpense,
  type LedgerEntry,
} from '../ledger/ledger';
import {
  subscriptions,
  type OccurrenceRow,
  type SubscriptionRule,
} from './subscriptions';

function shareBps(part: bigint, whole: bigint): number | null {
  return whole > 0n ? Number((part * 10000n) / whole) : null;
}

/**
 * Block "Saúde financeira" on the home screen, for `month`:
 * - committed income: fixed bills and subscriptions (as in the
 *   "Assinaturas" block) plus installments, over the month's income;
 * - the month's result: what came in − what went out − what is still to go
 *   out, and the same with what is still to come in;
 * - the savings rate that result gives, compared with the goal on screen.
 * Card charges count in their invoice month (decision 0004).
 */
export function financialHealth(input: {
  month: string;
  entries: LedgerEntry[];
  rules: SubscriptionRule[];
  rows: OccurrenceRow[];
}) {
  const { month, entries } = input;
  const fixed = subscriptions({
    month,
    rules: input.rules,
    rows: input.rows,
    entries,
    categories: new Map(),
  });

  let installments = 0n;
  let toLeave = 0n;
  let toReceive = 0n;
  for (const entry of entries) {
    const status = entry.status ?? 'POSTED';
    if (status === 'CANCELED' || competenceMonth(entry) !== month) continue;
    if (entry.type === 'EXPENSE' && (entry.installmentCount ?? 0) > 1) {
      installments += entry.amount;
    }
    if (status !== 'PENDING') continue;
    if (entry.type === 'EXPENSE') toLeave += entry.amount;
    if (entry.type === 'INCOME') toReceive += entry.amount;
  }

  const posted = monthIncomeAndExpense(entries, month);
  const result = posted.income - posted.expense - toLeave;
  const expectedIncome = posted.income + toReceive;
  const expectedResult = result + toReceive;
  const committed = fixed.total + installments;

  return {
    month,
    commitment: {
      income: fixed.income,
      fixed: fixed.total,
      installments,
      total: committed,
      bps: shareBps(committed, fixed.income),
    },
    result: {
      received: posted.income,
      spent: posted.expense,
      toLeave,
      toReceive,
      /** In − out − still to go out. */
      value: result,
      /** Same, with the income still to come in. */
      expected: expectedResult,
    },
    savings: {
      income: expectedIncome,
      saved: expectedResult,
      bps: shareBps(expectedResult, expectedIncome),
    },
    hasData:
      expectedIncome > 0n ||
      posted.expense > 0n ||
      toLeave > 0n ||
      committed > 0n,
  };
}
