import { useTranslation } from "react-i18next";
import { Icon } from "@/components/Icon";
import { Money } from "@/components/Money";
import { ErrorNote, Panel, StatStrip } from "@/components/Page";
import { useFormatMoney } from "@/hooks/useHideValues";
import { errorMessage } from "@/lib/api";
import { categoryLabel } from "@/lib/categories";
import { formatMonth, formatPercent } from "@/lib/format";
import { useSubscriptions, type SubscriptionItem, type Subscriptions } from "@/lib/queries";
import { shareOfTotal, subscriptionAlerts } from "@/lib/subscriptions";
import { shiftMonth } from "@/lib/dates";

/**
 * "Assinaturas e contas fixas": what the monthly recurring charges cost, how
 * much of the income they take, which went up and which are new.
 */
export function SubscriptionsCard({ month }: { month: string }) {
  const { t } = useTranslation();
  const query = useSubscriptions(month);
  const data = query.data;

  if (query.isError) {
    return <ErrorNote>{errorMessage(query.error)}</ErrorNote>;
  }

  return (
    <Panel
      className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      title={t("analytics.subscriptions.title")}
      subtitle={data && data.count > 0 ? t("analytics.subscriptions.subtitle", { count: data.count }) : undefined}
    >
      {!data ? (
        <div className="skeleton h-40" />
      ) : data.count === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <Icon name="repeat" size={16} />
          </span>
          <span className="min-w-0 text-sm">
            {t("analytics.subscriptions.empty.title")}
            <span className="block text-xs text-muted">{t("analytics.subscriptions.empty.description")}</span>
          </span>
        </div>
      ) : (
        <div className="space-y-5">
          <StatStrip
            items={[
              { label: t("analytics.subscriptions.total"), value: <Money amount={data.total} /> },
              { label: t("analytics.subscriptions.yearly"), value: <Money amount={data.yearly} /> },
              {
                label: t("analytics.subscriptions.ofIncome"),
                value:
                  data.incomeBps === null ? (
                    <span className="text-sm text-faint">{t("analytics.subscriptions.noIncome")}</span>
                  ) : (
                    formatPercent(data.incomeBps)
                  ),
              },
            ]}
          />
          <Alerts data={data} />
          <List data={data} />
        </div>
      )}
    </Panel>
  );
}

function Alerts({ data }: { data: Subscriptions }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const { increased, added } = subscriptionAlerts(data);
  if (increased.length === 0 && added.length === 0) return null;
  const previousMonth = formatMonth(shiftMonth(data.month, -1));
  return (
    <div className="grid gap-3 @3xl:grid-cols-2">
      {increased.length > 0 ? (
        <div className="rounded-2xl bg-warning/10 p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs text-warning">
            <Icon name="trend" size={14} />
            {t("analytics.subscriptions.increasesTitle")}
          </p>
          <ul className="space-y-1.5 text-sm">
            {increased.map((item) => (
              <li key={item.id}>
                <span className="font-medium">{item.description}</span>
                <span className="block text-xs text-muted">
                  {t("analytics.subscriptions.increase", {
                    amount: money(item.increase!),
                    percent: formatPercent(item.increaseBps),
                    month: previousMonth,
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {added.length > 0 ? (
        <div className="rounded-2xl bg-accent/10 p-3">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs text-accent">
            <Icon name="plus" size={14} />
            {t("analytics.subscriptions.addedTitle")}
          </p>
          <ul className="space-y-1.5 text-sm">
            {added.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <span className="truncate">{item.description}</span>
                <Money amount={item.amount} className="text-muted" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function List({ data }: { data: Subscriptions }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="mb-1.5 text-xs text-muted">{t("analytics.subscriptions.list")}</p>
      <ul className="divide-y divide-line">
        {data.items.map((item) => (
          <Row key={item.id} item={item} total={data.total} />
        ))}
      </ul>
    </div>
  );
}

function Row({ item, total }: { item: SubscriptionItem; total: string }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const details = [
    categoryLabel(item.category.name),
    t("analytics.subscriptions.day", { day: item.dayOfMonth }),
    item.onCard ? t("analytics.subscriptions.card") : null,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-4 py-2.5 text-sm">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate">{item.description || categoryLabel(item.category.name)}</span>
          {item.isNew ? (
            <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">
              {t("analytics.subscriptions.new")}
            </span>
          ) : null}
          {item.increase !== null ? (
            <span className="shrink-0 rounded-full bg-warning/15 px-2 py-0.5 text-[11px] text-warning">
              {formatPercent(item.increaseBps, true)}
            </span>
          ) : null}
        </span>
        <span className="block truncate text-xs text-faint">{details.join(" · ")}</span>
        <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-2">
          <span className="block h-full rounded-full bg-accent/60" style={{ width: `${shareOfTotal(item.amount, total)}%` }} />
        </span>
      </span>
      <span className="shrink-0 text-right">
        <Money amount={item.amount} className="block" />
        <span className="text-xs text-faint">{t("analytics.subscriptions.perYear", { amount: money(item.yearly) })}</span>
      </span>
    </li>
  );
}
