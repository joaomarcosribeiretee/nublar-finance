/** Minor-unit BigInts become strings, the API's money format; the rest stays. */
export type MoneyJson<T> = T extends bigint
  ? string
  : T extends (infer U)[]
    ? MoneyJson<U>[]
    : T extends object
      ? { [K in keyof T]: MoneyJson<T[K]> }
      : T;

export function moneyJson<T>(value: T): MoneyJson<T> {
  if (typeof value === 'bigint') return value.toString() as MoneyJson<T>;
  if (Array.isArray(value)) return value.map(moneyJson) as MoneyJson<T>;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, moneyJson(item)]),
    ) as MoneyJson<T>;
  }
  return value as MoneyJson<T>;
}
