import type { ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import { DEFAULT_PREFERENCES } from "@nublar/validation";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Money } from "@/components/Money";
import { ErrorNote, Panel, ProgressBar } from "@/components/Page";
import { RESERVE_LOW_TENTHS, useReserve } from "@/features/analytics/Insights";
import { usePreferences } from "@/hooks/usePreferences";
import { errorMessage } from "@/lib/api";
import { formatPercent } from "@/lib/format";
import { SAVINGS_GOAL_OPTIONS, commitmentTone, goalProgress, pointsToGoal } from "@/lib/financialHealth";
import { formatTenths } from "@/lib/insights";
import { useAnalytics, useFinancialHealth, type FinancialHealth } from "@/lib/queries";

const toneText = { positive: "", warning: "text-warning", negative: "text-negative" } as const;

/**
 * "Saúde financeira" on the home screen: how much of the income is already
 * committed, the savings the month points to against the user's goal, the
 * emergency reserve (summary of the Análises card) and the month's result.
 */
export function FinancialHealthCard({ month, onAnalytics }: { month: string; onAnalytics: () => void }) {
  const { t } = useTranslation();
  const query = useFinancialHealth(month);
  const data = query.data;

  if (query.isError) {
    return <ErrorNote>{errorMessage(query.error)}</ErrorNote>;
  }

  return (
    <Panel
      className={`transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}
      title={t("home.health.title")}
      subtitle={t("home.health.subtitle")}
      actions={
        <Button variant="ghost" className="h-8 px-3 text-xs" onClick={onAnalytics}>
          {t("home.health.open")}
        </Button>
      }
    >
      {!data ? (
        <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      ) : !data.hasData ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
            <Icon name="gauge" size={16} />
          </span>
          <span className="min-w-0 text-sm">
            {t("home.health.empty.title")}
            <span className="block text-xs text-muted">{t("home.health.empty.description")}</span>
          </span>
        </div>
      ) : (
        <div className="grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-4">
          <Commitment data={data} />
          <Savings data={data} />
          <Reserve month={month} />
          <Result data={data} />
        </div>
      )}
    </Panel>
  );
}

function Tile({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl bg-surface-2 p-4">
      <p className="text-xs text-muted">{label}</p>
      <div className="font-display text-2xl tracking-tight tabular">{value}</div>
      {children ? <div className="space-y-1.5 text-xs text-faint">{children}</div> : null}
    </div>
  );
}

function Commitment({ data }: { data: FinancialHealth }) {
  const { t } = useTranslation();
  const { commitment } = data;
  const tone = commitmentTone(commitment.bps);
  return (
    <Tile
      label={t("home.health.commitment.label")}
      value={
        commitment.bps === null ? (
          <span className="text-base text-faint">{t("home.health.commitment.noIncome")}</span>
        ) : (
          <span className={toneText[tone]}>{formatPercent(commitment.bps)}</span>
        )
      }
    >
      {commitment.bps !== null ? <ProgressBar value={commitment.bps / 100} tone={tone} marker={50} /> : null}
      <p>
        <Trans
          i18nKey="home.health.commitment.detail"
          components={{
            fixed: <Money amount={commitment.fixed} className="text-muted" />,
            installments: <Money amount={commitment.installments} className="text-muted" />,
            income: <Money amount={commitment.income} className="text-muted" />,
          }}
        />
      </p>
    </Tile>
  );
}

function Savings({ data }: { data: FinancialHealth }) {
  const { t } = useTranslation();
  const { preferences, update } = usePreferences();
  const goal = preferences.savingsGoalBps ?? DEFAULT_PREFERENCES.savingsGoalBps;
  const { bps } = data.savings;
  const missing = pointsToGoal(bps, goal);
  return (
    <Tile
      label={t("home.health.savings.label")}
      value={
        bps === null ? (
          <span className="text-base text-faint">{t("home.health.savings.noIncome")}</span>
        ) : (
          <span className={bps < 0 ? "text-negative" : missing === 0 ? "text-positive" : ""}>{formatPercent(bps)}</span>
        )
      }
    >
      {bps !== null ? (
        <ProgressBar value={goalProgress(bps, goal)} tone={missing === 0 ? "positive" : "warning"} />
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <span>
          {bps === null
            ? null
            : missing === 0
              ? t("home.health.savings.reached")
              : t("home.health.savings.below", { points: missing })}
        </span>
        <label className="flex shrink-0 items-center gap-1.5">
          {t("home.health.savings.goal")}
          <select
            className="rounded-lg border border-line-strong bg-surface px-1.5 py-0.5 text-xs text-foreground outline-none focus:border-accent/60"
            value={goal}
            onChange={(event) => update({ savingsGoalBps: Number(event.target.value) })}
          >
            {(SAVINGS_GOAL_OPTIONS.includes(goal) ? SAVINGS_GOAL_OPTIONS : [...SAVINGS_GOAL_OPTIONS, goal].sort((a, b) => a - b)).map(
              (option) => (
                <option key={option} value={option}>
                  {t("home.health.savings.goalOption", { percent: `${option / 100}%` })}
                </option>
              ),
            )}
          </select>
        </label>
      </div>
    </Tile>
  );
}

function Reserve({ month }: { month: string }) {
  const { t } = useTranslation();
  const analytics = useAnalytics(month, 12);
  const { failed, tenths } = useReserve(analytics.data);
  return (
    <Tile
      label={t("home.health.reserve.label")}
      value={
        failed ? (
          <span className="text-base text-negative">{errorMessage(failed)}</span>
        ) : tenths === null ? (
          analytics.data ? (
            <span className="text-base text-faint">{t("home.health.reserve.empty")}</span>
          ) : (
            <span className="skeleton inline-block h-7 w-24" />
          )
        ) : (
          <span className={tenths < RESERVE_LOW_TENTHS ? "text-warning" : ""}>
            {tenths === 10
              ? t("home.health.reserve.month", { value: formatTenths(tenths) })
              : t("home.health.reserve.months", { value: formatTenths(tenths) })}
          </span>
        )
      }
    >
      <p>{t("analytics.reserve.usual")}</p>
    </Tile>
  );
}

function Result({ data }: { data: FinancialHealth }) {
  const { result } = data;
  const { t } = useTranslation();
  return (
    <Tile label={t("home.health.result.label")} value={<Money amount={result.value} tone="auto" />}>
      <p>
        <Trans
          i18nKey="home.health.result.detail"
          components={{
            received: <Money amount={result.received} className="text-muted" />,
            spent: <Money amount={result.spent} className="text-muted" />,
            toLeave: <Money amount={result.toLeave} className="text-muted" />,
          }}
        />
      </p>
      {BigInt(result.toReceive) > 0n ? (
        <p>
          <Trans
            i18nKey="home.health.result.incoming"
            components={{
              toReceive: <Money amount={result.toReceive} className="text-muted" />,
              expected: <Money amount={result.expected} tone="auto" />,
            }}
          />
        </p>
      ) : null}
    </Tile>
  );
}
