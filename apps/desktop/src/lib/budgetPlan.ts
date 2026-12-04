import type { BudgetStatus } from "@/lib/queries";

/** Grid cell colour per budget status, from the tokens; null = not tracked. */
export function budgetCellClass(status: BudgetStatus | null, solid = false): string {
  switch (status) {
    case "OK":
      return solid ? "bg-positive" : "bg-positive/25";
    case "WARNING":
      return solid ? "bg-warning" : "bg-warning/35";
    case "OVER":
      return solid ? "bg-negative" : "bg-negative/40";
    default:
      return "bg-surface-2";
  }
}

/** Text colour for an amount that depends on how the budget is going. */
export function budgetTextClass(status: BudgetStatus): string {
  return status === "OVER" ? "text-negative" : status === "WARNING" ? "text-warning" : "";
}
