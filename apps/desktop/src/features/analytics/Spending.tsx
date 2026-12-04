import { useTranslation } from "react-i18next";
import { Icon } from "@/components/Icon";
import { Money } from "@/components/Money";
import { ErrorNote, Panel } from "@/components/Page";
import { useFormatMoney } from "@/hooks/useHideValues";
import { errorMessage } from "@/lib/api";
import { barHeights, percentOf } from "@/lib/cardsOverview";
import { categoryLabel } from "@/lib/categories";
import { formatDate, formatMonth, formatPercent, weekdayNames } from "@/lib/format";
import { useSpending, type Spending } from "@/lib/queries";
import { calendarWeeks, heatClass, sparklinePoints } from "@/lib/spending";

/**
 * "Para onde o dinheiro foi": the biggest expenses, the merchants that take
 * the most, each category against its recent average and the days money
 * left. Own money only; card charges count in their invoice month.
 */
export function SpendingCard({ month }: { month: string }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const query = useSpending(month);
  const data = query.data;

  if (query.isError) {
    return <ErrorNote>{errorMessage(query.error)}</ErrorNote>;
  }

  return (
    <Panel
      className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      title={t("analytics.spending.title")}
      subtitle={
        data && data.count > 0
          ? t("analytics.spending.subtitle", { count: data.count, amount: money(data.total) })
          : undefined
      }
    >
      {!data ? (
        <div className="skeleton h-40" />
      ) : data.count === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <Icon name="receipt" size={16} />
          </span>
          <span className="min-w-0 text-sm">
            {t("analytics.spending.empty.title")}
            <span className="block text-xs text-muted">{t("analytics.spending.empty.description")}</span>
          </span>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-8 @3xl:grid-cols-2">
            <Top data={data} />
            <Merchants data={data} />
          </div>
          <Trends data={data} />
          <div className="grid gap-8 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <Days data={data} />
            <Weekdays data={data} />
          </div>
        </div>
      )}
    </Panel>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="text-sm font-medium">{title}</p>
      {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Top({ data }: { data: Spending }) {
  const { t } = useTranslation();
  return (
    <Section title={t("analytics.spending.top.title")}>
      <ol className="divide-y divide-line">
        {data.top.map((item, index) => {
          const details = [
            item.category ? categoryLabel(item.category.name) : t("analytics.spending.noCategory"),
            formatDate(item.date),
            item.installment ? t("analytics.spending.top.installment", item.installment) : null,
            item.onCard && !item.installment ? t("analytics.spending.top.card") : null,
          ].filter(Boolean);
          return (
            <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="w-5 shrink-0 text-right text-xs tabular text-faint">{index + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{item.description || details[0]}</span>
                <span className="block truncate text-xs text-faint">{details.join(" · ")}</span>
              </span>
              <Money amount={item.amount} className="shrink-0" />
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

function Merchants({ data }: { data: Spending }) {
  const { t } = useTranslation();
  const top = data.merchants[0]?.amount ?? "0";
  return (
    <Section title={t("analytics.spending.merchants.title")}>
      <ul className="space-y-3">
        {data.merchants.map((merchant) => (
          <li key={merchant.name} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {merchant.name}
                <span className="ml-2 text-xs text-faint">
                  {t("analytics.spending.merchants.times", { count: merchant.count })}
                </span>
              </span>
              <Money amount={merchant.amount} className="shrink-0" />
            </div>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
              <span className="block h-full rounded-full bg-accent/70" style={{ width: `${percentOf(merchant.amount, top)}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Trends({ data }: { data: Spending }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const { months, items } = data.trends;
  return (
    <Section title={t("analytics.spending.trends.title")} subtitle={t("analytics.spending.trends.subtitle")}>
      <ul className="grid gap-x-8 gap-y-1 @3xl:grid-cols-2">
        {items.map((item) => {
          const up = item.changeBps !== null && item.changeBps > 0;
          const name = item.category ? categoryLabel(item.category.name) : t("analytics.spending.noCategory");
          return (
            <li key={item.category?.id ?? "none"} className="flex items-center gap-3 py-1.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <svg
                viewBox="-2 -2 84 24"
                className="h-6 w-20 shrink-0 overflow-visible"
                role="img"
                aria-label={`${name}: ${months.map((m, i) => `${formatMonth(m, "short")} ${item.series[i].amount === null ? "—" : money(item.series[i].amount!)}`).join(", ")}`}
              >
                <polyline
                  points={sparklinePoints(item.series.map((point) => point.amount), 80, 20)}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </svg>
              <span className="w-28 shrink-0 text-right">
                <Money amount={item.amount} className="block" />
                <span
                  className={`text-[11px] ${item.changeBps === null || item.changeBps === 0 ? "text-faint" : up ? "text-negative" : "text-positive"}`}
                  title={item.average !== null ? t("analytics.spending.trends.vsAverage", { amount: money(item.average) }) : undefined}
                >
                  {item.changeBps === null
                    ? t("analytics.spending.trends.noBase")
                    : formatPercent(item.changeBps, true)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Days({ data }: { data: Spending }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const weeks = calendarWeeks(data.calendar.days);
  return (
    <Section title={t("analytics.spending.days.title")} subtitle={t("analytics.spending.days.subtitle")}>
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-faint">
        {weekdayNames().map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="mt-1 space-y-1">
        {weeks.map((week, index) => (
          <div key={index} className="grid grid-cols-7 gap-1">
            {week.map((day, cell) =>
              day ? (
                <span
                  key={day.date}
                  title={t("analytics.spending.days.cell", { date: formatDate(day.date), amount: money(day.amount) })}
                  aria-label={t("analytics.spending.days.cell", { date: formatDate(day.date), amount: money(day.amount) })}
                  className={`flex h-8 items-start justify-end rounded-md p-1 text-[10px] tabular ${heatClass(day.level)} ${day.level >= 3 ? "text-accent-fg" : "text-faint"} ${day.high ? "ring-2 ring-negative/70" : ""}`}
                >
                  {Number(day.date.slice(8, 10))}
                </span>
              ) : (
                <span key={`pad-${cell}`} />
              ),
            )}
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-faint">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm ring-2 ring-negative/70" />
          {t("analytics.spending.days.high")}
        </span>
        <span>{t("analytics.spending.days.average", { amount: money(data.calendar.dailyAverage) })}</span>
      </div>
    </Section>
  );
}

function Weekdays({ data }: { data: Spending }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const names = weekdayNames();
  const heights = barHeights(data.weekdays.map((day) => day.amount));
  const top = Math.max(...heights);
  return (
    <Section title={t("analytics.spending.weekdays.title")}>
      <div className="flex h-40 items-end gap-2">
        {data.weekdays.map((day, index) => (
          <div
            key={day.weekday}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            title={`${names[day.weekday]}: ${money(day.amount)}`}
          >
            <span
              className={`w-full rounded-md ${heights[index] === top && top > 0 ? "bg-accent" : "bg-faint/40"}`}
              style={{ height: `${Math.max(heights[index] * 0.85, 2)}%` }}
            />
            <span className="text-[11px] uppercase text-faint">{names[day.weekday]}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}
