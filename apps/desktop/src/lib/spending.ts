import type { SpendingDay } from "@/lib/queries";

/** Heat cell colour per level (0 = no spending), from the tokens. */
export function heatClass(level: number): string {
  switch (level) {
    case 1:
      return "bg-accent/20";
    case 2:
      return "bg-accent/40";
    case 3:
      return "bg-accent/65";
    case 4:
      return "bg-accent";
    default:
      return "bg-surface-2";
  }
}

/** The month as calendar weeks, Sunday first; null pads the edges. */
export function calendarWeeks(days: SpendingDay[]): (SpendingDay | null)[][] {
  if (days.length === 0) return [];
  const offset = new Date(`${days[0].date}T12:00:00Z`).getUTCDay();
  const cells: (SpendingDay | null)[] = [...Array.from({ length: offset }, () => null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/**
 * SVG polyline points for a sparkline `width`×`height`, months without data
 * skipped. Flat at the bottom when everything is zero.
 */
export function sparklinePoints(values: (string | null)[], width: number, height: number): string {
  const known = values.map((value) => (value === null ? null : BigInt(value)));
  const top = known.reduce<bigint>((max, value) => (value !== null && value > max ? value : max), 0n);
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return known
    .map((value, index) => {
      if (value === null) return null;
      const ratio = top > 0n ? Number((value * 1000n) / top) / 1000 : 0;
      const y = height - ratio * height;
      return `${Math.round(index * step * 10) / 10},${Math.round(y * 10) / 10}`;
    })
    .filter((point) => point !== null)
    .join(" ");
}
