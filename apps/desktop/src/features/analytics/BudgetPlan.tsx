import { Trans, useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Money } from "@/components/Money";
import { ErrorNote, Panel } from "@/components/Page";
import { useFormatMoney } from "@/hooks/useHideValues";
import { errorMessage } from "@/lib/api";
import { budgetCellClass, budgetTextClass } from "@/lib/budgetPlan";
import { categoryLabel } from "@/lib/categories";
import { formatMonth } from "@/lib/format";
import { useBudgetPlan, type BudgetPlan, type BudgetStatus } from "@/lib/queries";

/**
 * "Quanto ainda posso gastar": what still fits per remaining day, overall
 * and per category, with the categories near or past their limit first and
 * six months of each category against its limit.
 */
export function BudgetPlanCard({ month, onManage }: { month: string; onManage: () => void }) {
  const { t } = useTranslation();
  const plan = useBudgetPlan(month);
  const data = plan.data;

  if (plan.isError) {
    return <ErrorNote>{errorMessage(plan.error)}</ErrorNote>;
  }

  return (
    <Panel
      className={`transition-opacity ${plan.isPlaceholderData ? "opacity-60" : ""}`}
      title={t("analytics.budgetPlan.title")}
      subtitle={
        data
          ? data.daysLeft > 0
            ? t("analytics.budgetPlan.daysLeft", { count: data.daysLeft })
            : t("analytics.budgetPlan.closed")
          : undefined
      }
    >
      {!data ? (
        <div className="skeleton h-40" />
      ) : data.items.length === 0 ? (
        <button
          type="button"
          onClick={onManage}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4 text-left transition-colors hover:border-accent/50"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <Icon name="gauge" size={16} />
          </span>
          <span className="min-w-0 text-sm">
            {t("analytics.budgetPlan.empty.title")}
            <span className="block text-xs text-muted">{t("analytics.budgetPlan.empty.description")}</span>
          </span>
        </button>
      ) : (
        <div className="space-y-6">
          <Headline data={data} />
          <Categories data={data} />
          <History data={data} />
          <div className="flex justify-end">
            <Button variant="ghost" className="h-8 px-3 text-xs" onClick={onManage}>
              {t("planning.overview.adjust")}
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Headline({ data }: { data: BudgetPlan }) {
  const { t } = useTranslation();
  const { totals } = data;
  const over = BigInt(totals.remaining) < 0n;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      {totals.perDay !== null ? (
        <div>
          <p className="text-xs text-muted">{t("analytics.budgetPlan.perDayLabel")}</p>
          <p className={`mt-1 font-display text-3xl tracking-tight ${budgetTextClass(totals.status)}`}>
            <Money amount={totals.perDay} />
            <span className="ml-1.5 text-base text-muted">{t("analytics.budgetPlan.perDay")}</span>
          </p>
        </div>
      ) : null}
      <p className="text-sm text-muted">
        {over ? (
          <Trans
            i18nKey="analytics.budgetPlan.overSummary"
            components={{ over: <Money amount={totals.remaining.slice(1)} className="text-negative" /> }}
          />
        ) : (
          <Trans
            i18nKey="analytics.budgetPlan.summary"
            components={{
              remaining: <Money amount={totals.remaining} className="text-foreground" />,
              limit: <Money amount={totals.limit} />,
              spent: <Money amount={totals.spent} />,
            }}
          />
        )}
      </p>
    </div>
  );
}

/** Attention first (≥ 80% or over), then the rest, each with what fits per day. */
function Categories({ data }: { data: BudgetPlan }) {
  const { t } = useTranslation();
  const attention = new Set(data.attention.map((item) => item.category.id));
  const rest = data.items.filter((item) => !attention.has(item.category.id));
  return (
    <div className="space-y-4">
      {data.attention.length > 0 ? (
        <CategoryList title={t("analytics.budgetPlan.attention")} items={data.attention} highlight />
      ) : null}
      {rest.length > 0 ? (
        <CategoryList
          title={data.attention.length > 0 ? t("analytics.budgetPlan.others") : t("analytics.budgetPlan.byCategory")}
          items={rest}
        />
      ) : null}
    </div>
  );
}

function CategoryList({
  title,
  items,
  highlight,
}: {
  title: string;
  items: BudgetPlan["items"];
  highlight?: boolean;
}) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted">{title}</p>
      <ul className="-mx-2 grid items-start gap-x-6 gap-y-1 @3xl:grid-cols-2">
        {items.map((item) => {
          const over = BigInt(item.remaining) < 0n;
          return (
            <li
              key={item.category.id}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-sm ${highlight ? "bg-surface-2" : ""}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <StatusDot status={item.status} />
                <span className="truncate">{categoryLabel(item.category.name)}</span>
              </span>
              <span className="shrink-0 text-right tabular">
                {item.perDay !== null && !over ? (
                  <span className={`block ${budgetTextClass(item.status)}`}>
                    <Money amount={item.perDay} />
                    <span className="text-xs text-muted"> /{t("analytics.budgetPlan.perDay")}</span>
                  </span>
                ) : null}
                <span className={`block text-xs ${over ? "text-negative" : "text-faint"}`}>
                  {over
                    ? t("analytics.budgetPlan.overBy", { amount: money(item.remaining.slice(1)) })
                    : t("analytics.budgetPlan.remaining", { amount: money(item.remaining) })}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusDot({ status }: { status: BudgetStatus }) {
  return <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${budgetCellClass(status, true)}`} />;
}

/** Category × month grid coloured by status against the limit. */
function History({ data }: { data: BudgetPlan }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const { months, rows } = data.history;
  const legend: { status: BudgetStatus | null; label: string }[] = [
    { status: "OK", label: t("analytics.budgetPlan.history.within") },
    { status: "WARNING", label: t("analytics.budgetPlan.history.near") },
    { status: "OVER", label: t("analytics.budgetPlan.history.over") },
    { status: null, label: t("analytics.budgetPlan.history.untracked") },
  ];
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{t("analytics.budgetPlan.history.title")}</p>
          <p className="text-xs text-muted">{t("analytics.budgetPlan.history.subtitle")}</p>
        </div>
        <ul className="flex flex-wrap gap-3 text-[11px] text-faint">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-sm ${budgetCellClass(item.status)}`} />
              {item.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="scroll-quiet overflow-x-auto">
        <table className="w-full min-w-[420px] table-fixed border-separate border-spacing-1 text-xs">
          <colgroup>
            <col className="w-36" />
            {months.map((month) => (
              <col key={month} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="sr-only">{t("analytics.budgetPlan.byCategory")}</th>
              {months.map((month) => (
                <th key={month} className="pb-1 text-center font-normal text-faint">
                  {formatMonth(month, "short")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.category.id}>
                <th scope="row" className="truncate pr-2 text-left font-normal text-muted">
                  {categoryLabel(row.category.name)}
                </th>
                {row.cells.map((cell) => {
                  const label = t("analytics.budgetPlan.history.cell", {
                    month: formatMonth(cell.month),
                    spent: money(cell.spent),
                    limit: money(row.limit),
                  });
                  return (
                    <td key={cell.month} title={label} aria-label={label} className={`h-7 rounded-md ${budgetCellClass(cell.status)}`} />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
