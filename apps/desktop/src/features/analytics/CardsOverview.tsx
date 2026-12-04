import { Trans, useTranslation } from "react-i18next";
import { Icon } from "@/components/Icon";
import { Money } from "@/components/Money";
import { ErrorNote, Panel } from "@/components/Page";
import { useFormatMoney } from "@/hooks/useHideValues";
import { errorMessage } from "@/lib/api";
import { barHeights, invoiceSegments, limitSegments, type InvoicePart } from "@/lib/cardsOverview";
import { formatDate, formatMonth, formatPercent } from "@/lib/format";
import { useCardsOverview, type CardOverview, type CardsOverview } from "@/lib/queries";

const partColor: Record<InvoicePart, string> = {
  confirmed: "bg-accent",
  scheduled: "bg-accent/40",
  installments: "bg-transfer",
};

/**
 * "Cartões e faturas": the user's own cards only. Limit used now and once
 * the scheduled charges land, what the invoice at hand is made of, a year of
 * invoices, the installments on the coming invoices and when each plan ends.
 */
export function CardsOverviewCard({ month }: { month: string }) {
  const { t } = useTranslation();
  const query = useCardsOverview(month);
  const data = query.data;

  if (query.isError) {
    return <ErrorNote>{errorMessage(query.error)}</ErrorNote>;
  }

  return (
    <Panel
      className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      title={t("analytics.cards.title")}
      subtitle={t("analytics.cards.subtitle")}
    >
      {!data ? (
        <div className="skeleton h-40" />
      ) : data.cards.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <Icon name="card" size={16} />
          </span>
          <span className="min-w-0 text-sm">
            {t("analytics.cards.empty.title")}
            <span className="block text-xs text-muted">{t("analytics.cards.empty.description")}</span>
          </span>
        </div>
      ) : (
        <div className="space-y-6">
          <div className={`grid gap-4 ${data.cards.length > 1 ? "@3xl:grid-cols-2" : ""}`}>
            {data.cards.map((card) => (
              <CardBlock key={card.id} card={card} />
            ))}
          </div>
          <div className="grid gap-6 @3xl:grid-cols-2">
            <Committed data={data} />
            <Plans data={data} />
          </div>
        </div>
      )}
    </Panel>
  );
}

function CardBlock({ card }: { card: CardOverview }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const limit = limitSegments(card);
  const heights = barHeights(card.history.map((point) => point.total));
  return (
    <div className="space-y-4 rounded-2xl bg-surface-2 p-4">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon name="card" size={15} className="text-muted" />
        <span className="truncate">{card.name}</span>
      </p>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
          <span className="text-muted">{t("analytics.cards.limit.label")}</span>
          <span className="tabular text-muted">
            <Trans
              i18nKey="analytics.cards.limit.of"
              components={{ used: <Money amount={card.used} className="text-foreground" />, limit: <Money amount={card.limit} /> }}
            />
          </span>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-hover-strong">
          <span className="h-full bg-accent" style={{ width: `${limit.used}%` }} />
          <span className="h-full bg-accent/40" style={{ width: `${limit.scheduled}%` }} />
        </div>
        <div className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[11px] text-faint">
          <span>
            {t("analytics.cards.limit.now")}: {formatPercent(card.usedBps)}
          </span>
          <span>
            {t("analytics.cards.limit.forecast")}: {formatPercent(card.forecastBps)}
          </span>
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-xs text-muted">
            {t("analytics.cards.next.label", { month: formatMonth(card.next.month) })} ·{" "}
            {t("analytics.cards.next.due", { date: formatDate(card.next.dueDate) })}
          </span>
          <Money amount={card.next.total} className="text-sm" />
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-hover-strong">
          {invoiceSegments(card.next).map((segment) => (
            <span key={segment.part} className={`h-full ${partColor[segment.part]}`} style={{ width: `${segment.width}%` }} />
          ))}
        </div>
        <ul className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
          {invoiceSegments(card.next).map((segment) => (
            <li key={segment.part} className="min-w-0">
              <span className="flex items-center gap-1.5 text-faint">
                <span className={`h-2 w-2 shrink-0 rounded-sm ${partColor[segment.part]}`} />
                {t(`analytics.cards.next.${segment.part}`)}
              </span>
              <Money amount={segment.amount} className="mt-0.5 block text-xs text-foreground" />
            </li>
          ))}
        </ul>
      </div>

      <div>
        <p className="mb-1.5 text-xs text-muted">{t("analytics.cards.history")}</p>
        <div className="flex h-16 items-end gap-1">
          {card.history.map((point, index) => {
            const label = t("analytics.cards.historyCell", { month: formatMonth(point.month), amount: money(point.total) });
            return (
              <span
                key={point.month}
                title={label}
                aria-label={label}
                className={`min-w-0 flex-1 rounded-sm ${point.month === card.next.month ? "bg-accent" : "bg-faint/40"}`}
                style={{ height: `${Math.max(heights[index], 3)}%` }}
              />
            );
          })}
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-faint">
          <span>{formatMonth(card.history[0].month, "short")}</span>
          <span>{formatMonth(card.history[card.history.length - 1].month, "short")}</span>
        </div>
      </div>
    </div>
  );
}

function Committed({ data }: { data: CardsOverview }) {
  const { t } = useTranslation();
  const heights = barHeights(data.committed.map((point) => point.amount));
  return (
    <div>
      <p className="text-sm font-medium">{t("analytics.cards.committed.title")}</p>
      <p className="mb-3 text-xs text-muted">{t("analytics.cards.committed.subtitle")}</p>
      <div className="flex h-32 items-end gap-2">
        {data.committed.map((point, index) => (
          <div key={point.month} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <Money amount={point.amount} className="max-w-full truncate text-[10px] text-muted" />
            <span className="w-full rounded-md bg-transfer/70" style={{ height: `${Math.max(heights[index] * 0.7, 2)}%` }} />
            <span className="text-[11px] text-faint">{formatMonth(point.month, "short")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Plans({ data }: { data: CardsOverview }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{t("analytics.cards.plans.title")}</p>
      {data.plans.length === 0 ? (
        <p className="text-xs text-faint">{t("analytics.cards.plans.none")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.plans.map((plan) => (
            <li key={plan.key} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate">{plan.description}</span>
                <span className="block truncate text-xs text-faint">
                  {plan.card.name} · {t("analytics.cards.plans.progress", { next: plan.nextNumber, count: plan.count })}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xs text-foreground">
                  {t("analytics.cards.plans.ends", { month: formatMonth(plan.endMonth, "short") })}
                </span>
                <span className="text-[11px] text-faint">
                  {t("analytics.cards.plans.left", { count: plan.left, amount: money(plan.leftTotal) })}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
