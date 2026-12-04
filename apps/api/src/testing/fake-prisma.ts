/**
 * In-memory stand-in for PrismaService in tests: each model answers
 * findMany/findFirst by evaluating the subset of Prisma's `where` that the
 * ledger, analytics and planning queries use. Rows carry their relations
 * (e.g. `card`, `category`) already attached.
 */
export type Row = Record<string, unknown>;

const OPERATORS = ['not', 'in', 'lt', 'lte', 'gt', 'gte'];

const comparable = (value: unknown) =>
  value instanceof Date ? value.getTime() : value;

/** Enough of Prisma's `where` for the queries behind these screens. */
export function matches(row: Row | null | undefined, where: Row): boolean {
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

export function fakePrisma(tables: Record<string, Row[]>) {
  const rows = (name: string, args?: { where?: Row }) =>
    (tables[name] ?? []).filter((row) => matches(row, args?.where ?? {}));
  const model = (name: string) => ({
    findMany: (args?: { where?: Row }) => Promise.resolve(rows(name, args)),
    findFirst: (args?: { where?: Row }) =>
      Promise.resolve(rows(name, args)[0] ?? null),
    count: (args?: { where?: Row }) => Promise.resolve(rows(name, args).length),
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
