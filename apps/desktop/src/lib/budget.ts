import type { BudgetStatus } from "@/lib/queries";

/** Progress bar tone for each budget status. */
export const budgetTone: Record<BudgetStatus, "positive" | "warning" | "negative"> = {
  OK: "positive",
  WARNING: "warning",
  OVER: "negative",
};
