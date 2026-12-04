/** Goals offered on the home card: 5% to 50%, in basis points. */
export const SAVINGS_GOAL_OPTIONS = Array.from({ length: 10 }, (_, i) => (i + 1) * 500);

/**
 * Tone of the committed income: up to half is comfortable, up to 70% is
 * tight, more than that leaves little room for the rest of the month.
 */
export function commitmentTone(bps: number | null): "positive" | "warning" | "negative" {
  if (bps === null || bps <= 5000) return "positive";
  return bps <= 7000 ? "warning" : "negative";
}

/** Bar fill (0–100) of the savings rate against the goal. */
export function goalProgress(bps: number | null, goalBps: number): number {
  if (bps === null || bps <= 0) return 0;
  if (goalBps <= 0) return 100;
  return Math.min((bps / goalBps) * 100, 100);
}

/** Percentage points still missing to reach the goal; 0 when reached. */
export function pointsToGoal(bps: number | null, goalBps: number): number {
  const missing = goalBps - (bps ?? 0);
  return missing > 0 ? Math.ceil(missing / 100) : 0;
}
