import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { AccountSelect } from "@/components/AccountSelect";
import { Button } from "@/components/Button";
import { controlClass, Field, MoneyInput, TextInput } from "@/components/Field";
import { Money } from "@/components/Money";
import { ErrorNote, ProgressBar } from "@/components/Page";
import { useToast } from "@/components/Toast";
import { budgetTone } from "@/features/planning/BudgetOverview";
import { CategoryChips } from "@/features/transactions/CategoryChips";
import { useFormatMoney } from "@/hooks/useHideValues";
import { t as i18nT } from "@/i18n";
import { errorMessage } from "@/lib/api";
import { categoryLabel } from "@/lib/categories";
import { todayLocal } from "@/lib/dates";
import { formatMonth } from "@/lib/format";
import { parseReaisToMinorUnits } from "@/lib/money";
import {
  useAccounts,
  useCardPanel,
  useCategories,
  useMarkPaidByHolder,
  useReimburseHolder,
  type Card,
  type InvoiceItem,
} from "@/lib/queries";

/** "Pagamento · Conta BB", or "Pago pelo titular (Pai)" when the holder paid. */
export function paymentLabel(item: Pick<InvoiceItem, "account">, card: Pick<Card, "ownerName">): string {
  return item.account
    ? i18nT("cards.detail.payment", { account: item.account.name })
    : i18nT("cards.thirdParty.holder.paidBy", { owner: card.ownerName });
}

/**
 * What the user spent on someone else's card this invoice, against the cap
 * they set themselves, by category, and over the last months.
 */
export function ThirdPartyPanel({ card, month }: { card: Card; month: string }) {
  const { t } = useTranslation();
  const money = useFormatMoney();
  const panel = useCardPanel(card.id, month);
  const data = panel.data;

  if (panel.isError) {
    return <ErrorNote>{errorMessage(panel.error)}</ErrorNote>;
  }
  if (!data) {
    return <div className="skeleton h-40 rounded-2xl" />;
  }

  const max = data.history.reduce((top, item) => {
    const value = BigInt(item.spent);
    return value > top ? value : top;
  }, 0n);

  return (
    <div className={`space-y-4 rounded-2xl bg-surface-2 p-4 transition-opacity ${panel.isPlaceholderData ? "opacity-60" : ""}`}>
      <div>
        <p className="text-xs text-muted">{t("cards.thirdParty.panel.title")}</p>
        <p className="mt-1 font-display text-2xl tracking-tight">
          {data.cap ? (
            <Trans
              i18nKey="cards.thirdParty.panel.spentOfCap"
              components={{ spent: <Money amount={data.spent} />, cap: <Money amount={data.cap} className="text-muted" /> }}
            />
          ) : (
            <Money amount={data.spent} />
          )}
        </p>
        {data.cap && data.status && data.remaining !== null ? (
          <div className="mt-3 space-y-1.5">
            <ProgressBar value={(data.usedBps ?? 0) / 100} tone={budgetTone[data.status]} />
            <p className={`text-xs ${data.status === "OVER" ? "text-negative" : "text-faint"}`}>
              {BigInt(data.remaining) >= 0n ? (
                <Trans i18nKey="cards.thirdParty.panel.left" components={{ amount: <Money amount={data.remaining} /> }} />
              ) : (
                <Trans
                  i18nKey="cards.thirdParty.panel.over"
                  components={{ amount: <Money amount={(-BigInt(data.remaining)).toString()} /> }}
                />
              )}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-faint">{t("cards.thirdParty.panel.noCap")}</p>
        )}
      </div>

      {data.categories.length > 0 ? (
        <div>
          <p className="mb-2 text-xs text-muted">{t("cards.thirdParty.panel.categories")}</p>
          <ul className="space-y-1.5">
            {data.categories.map((group) => (
              <li key={group.categoryId ?? "none"} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate">
                  {group.name ? categoryLabel(group.name) : t("transactions.noCategory")}
                </span>
                <Money amount={group.amount} className="text-muted" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-xs text-muted">{t("cards.thirdParty.panel.history")}</p>
        <div className="flex h-20 items-end gap-1.5">
          {data.history.map((item) => {
            const height = max > 0n ? Number((BigInt(item.spent) * 100n) / max) : 0;
            const active = item.month === data.month;
            const over = data.cap !== null && BigInt(item.spent) > BigInt(data.cap);
            return (
              <div
                key={item.month}
                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                title={`${formatMonth(item.month)}: ${money(item.spent)}`}
              >
                <span
                  className={`w-full rounded-md ${over ? "bg-negative/60" : active ? "bg-accent" : "bg-hover-strong"}`}
                  style={{ height: `${Math.max(height, item.spent === "0" ? 2 : 6)}%` }}
                />
                <span className={`max-w-full truncate text-[11px] ${active ? "text-foreground" : "text-faint"}`}>
                  {formatMonth(item.month, "short")}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The holder paid the bill: settles it without touching the user's accounts. */
export function HolderPaidButton({ card, month }: { card: Card; month: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const mark = useMarkPaidByHolder();
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    try {
      await mark.mutateAsync({ cardId: card.id, invoiceMonth: month, date: todayLocal() });
      toast(t("cards.thirdParty.holder.marked"));
    } catch (reason: unknown) {
      setError(errorMessage(reason));
    }
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <Button variant="primary" onClick={() => void confirm()} disabled={mark.isPending}>
        {t("cards.thirdParty.holder.markPaid")}
      </Button>
      {error ? (
        <span role="alert" className="text-xs text-negative">
          {error}
        </span>
      ) : null}
    </span>
  );
}

/** "Devolvi ao titular": the one part of this card that becomes the user's expense. */
export function ReimburseForm({ card, onDone }: { card: Card; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const accounts = useAccounts();
  const categories = useCategories();
  const reimburse = useReimburseHolder();
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayLocal());
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const chosenAccount = accountId || accounts.data?.[0]?.id || "";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const minor = parseReaisToMinorUnits(amount);
    if (!minor) {
      setError(t("cards.thirdParty.reimburse.errors.amount"));
      return;
    }
    if (!chosenAccount) {
      setError(t("cards.thirdParty.reimburse.errors.account"));
      return;
    }
    if (!categoryId) {
      setError(t("cards.thirdParty.reimburse.errors.category"));
      return;
    }
    try {
      await reimburse.mutateAsync({
        cardId: card.id,
        accountId: chosenAccount,
        categoryId,
        amount: minor,
        date,
        description: description.trim() || undefined,
      });
      toast(t("cards.thirdParty.reimburse.done"));
      onDone();
    } catch (reason: unknown) {
      setError(errorMessage(reason));
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="animate-enter space-y-4 rounded-2xl bg-surface-2 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <AccountSelect
          label={t("cards.thirdParty.reimburse.account")}
          accounts={accounts.data ?? []}
          value={chosenAccount}
          onChange={setAccountId}
        />
        <Field label={t("transactions.form.amount.single")}>
          <MoneyInput autoFocus value={amount} onChange={setAmount} />
        </Field>
        <Field label={t("transactions.form.date")}>
          <input
            className={controlClass}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </Field>
      </div>
      <CategoryChips
        kind="EXPENSE"
        categories={categories.data ?? []}
        value={categoryId}
        onChange={setCategoryId}
      />
      <Field label={t("cards.thirdParty.reimburse.description")}>
        <TextInput value={description} maxLength={200} onChange={setDescription} />
      </Field>
      <p className="text-xs text-faint">{t("cards.thirdParty.reimburse.hint")}</p>
      {error ? (
        <p role="alert" className="text-sm text-negative">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          {t("common.actions.cancel")}
        </Button>
        <Button variant="primary" type="submit" disabled={reimburse.isPending}>
          {t("cards.thirdParty.reimburse.submit")}
        </Button>
      </div>
    </form>
  );
}
