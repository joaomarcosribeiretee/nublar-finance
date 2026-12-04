import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/Button";
import { ErrorNote, PageHeader, StatStrip } from "@/components/Page";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { InstitutionMark } from "@/components/InstitutionMark";
import { Modal } from "@/components/Modal";
import { Money } from "@/components/Money";
import { errorMessage } from "@/lib/api";
import { cardOptionLabel } from "@/lib/cards";
import { accountTypeLabels } from "@/lib/labels";
import {
  useAccounts,
  useCards,
  useInstitutions,
  useSummary,
  type Account,
  type Card,
  type Institution,
} from "@/lib/queries";
import { CardForm } from "@/features/cards/CardsScreen";
import { AccountForm } from "./AccountForm";
import { AddInstitution } from "./AddInstitution";
import { InstitutionForm } from "./InstitutionForm";

type Dialog =
  | { kind: "add-institution" }
  | { kind: "cash" }
  | { kind: "institution"; institution: Institution }
  | { kind: "account"; account: Account }
  | { kind: "add-to"; institution: Institution; what: "account" | "card" };

export function InstitutionsScreen({
  month,
  adding,
  onAddingChange,
  onOpenCards,
  onOpenInvestments,
}: {
  month: string;
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
  onOpenCards: () => void;
  onOpenInvestments: () => void;
}) {
  const { t } = useTranslation();
  const institutions = useInstitutions();
  const accounts = useAccounts();
  const cards = useCards();
  const summary = useSummary(month);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const current: Dialog | null = adding ? { kind: "add-institution" } : dialog;
  const close = () => {
    setDialog(null);
    onAddingChange(false);
  };

  const loose = (accounts.data ?? []).filter((account) => !account.institution);
  const looseCards = (cards.data ?? []).filter((card) => !card.institutionId);
  const loading = institutions.isPending || accounts.isPending;
  // Any list failing means the screen cannot be trusted: say so, show nothing.
  const failure = institutions.error ?? accounts.error ?? cards.error ?? summary.error;
  const empty = !loading && institutions.data?.length === 0 && loose.length === 0 && looseCards.length === 0;

  return (
    <section className="animate-enter">
      <PageHeader
        eyebrow={t("institutions.eyebrow")}
        title={t("shell.screens.accounts")}
        actions={
          <>
            <Button variant="ghost" onClick={() => setDialog({ kind: "cash" })}>
              {t("institutions.cash")}
            </Button>
            <Button variant="primary" onClick={() => onAddingChange(true)}>
              <Icon name="plus" size={16} />
              {t("institutions.newShort")}
            </Button>
          </>
        }
      >
        {t("institutions.intro")}
      </PageHeader>

      {!failure && summary.data ? <div className="mt-6"><StatStrip columns="grid-cols-1 @lg:grid-cols-3" items={[
        { label: t("institutions.stats.cash"), value: <Money amount={summary.data.cash} /> },
        { label: t("institutions.stats.investments"), value: <Money amount={summary.data.investments} /> },
        { label: t("institutions.stats.count"), value: institutions.data?.length ?? "—" },
      ]} /></div> : null}
      <div className="institution-grid mt-6 grid items-start gap-4 @3xl:grid-cols-2">
        {failure ? <ErrorNote>{errorMessage(failure)}</ErrorNote> : null}
        {failure ? null : loading ? (
          [0, 1].map((index) => <div key={index} className="skeleton h-36 rounded-3xl" />)
        ) : empty ? (
          <div className="col-span-full"><EmptyState
            icon="bank"
            title={t("institutions.empty.title")}
            description={t("institutions.empty.description")}
            action={
              <Button variant="primary" onClick={() => onAddingChange(true)}>
                {t("home.onboarding.addInstitution")}
              </Button>
            }
          /></div>
        ) : (
          <>
            {institutions.data?.map((institution) => (
              <InstitutionPanel
                key={institution.id}
                institution={institution}
                accounts={(accounts.data ?? []).filter((a) => a.institution?.id === institution.id)}
                cards={(cards.data ?? []).filter((c) => c.institutionId === institution.id)}
                onEdit={() => setDialog({ kind: "institution", institution })}
                onAccount={(account) => setDialog({ kind: "account", account })}
                onCard={onOpenCards}
                onInvestments={onOpenInvestments}
                onAdd={(what) => setDialog({ kind: "add-to", institution, what })}
              />
            ))}
            {loose.length > 0 || looseCards.length > 0 ? (
              <InstitutionPanel
                institution={null}
                accounts={loose}
                cards={looseCards}
                onAccount={(account) => setDialog({ kind: "account", account })}
                onCard={onOpenCards}
              />
            ) : null}
          </>
        )}
      </div>

      <Modal open={current?.kind === "add-institution"} onClose={close} title={t("institutions.new")} width={560}>
        <AddInstitution onDone={close} />
      </Modal>
      <Modal open={current?.kind === "cash"} onClose={close} title={t("institutions.cash")}>
        <AccountForm account={null} institution={null} fixedType="CASH" onDone={close} />
      </Modal>
      <Modal
        open={current?.kind === "institution"}
        onClose={close}
        title={current?.kind === "institution" ? current.institution.name : ""}
      >
        {current?.kind === "institution" ? (
          <InstitutionForm institution={current.institution} onDone={close} />
        ) : null}
      </Modal>
      <Modal
        open={current?.kind === "account"}
        onClose={close}
        title={current?.kind === "account" ? current.account.label : ""}
      >
        {current?.kind === "account" ? (
          <AccountForm account={current.account} institution={current.account.institution} onDone={close} />
        ) : null}
      </Modal>
      <Modal
        open={current?.kind === "add-to"}
        onClose={close}
        title={
          current?.kind === "add-to"
            ? `${current.what === "card" ? t("institutions.newCard") : t("institutions.newAccount")} · ${current.institution.name}`
            : ""
        }
      >
        {current?.kind === "add-to" ? (
          current.what === "card" ? (
            <CardForm card={null} institutionId={current.institution.id} onDone={close} />
          ) : (
            <AccountForm account={null} institution={current.institution} onDone={close} />
          )
        ) : null}
      </Modal>
    </section>
  );
}

function InstitutionPanel({
  institution,
  accounts,
  cards,
  onEdit,
  onAccount,
  onCard,
  onInvestments,
  onAdd,
}: {
  institution: Institution | null;
  accounts: Account[];
  cards: Card[];
  onEdit?: () => void;
  onAccount: (account: Account) => void;
  onCard: () => void;
  onInvestments?: () => void;
  onAdd?: (what: "account" | "card") => void;
}) {
  const { t } = useTranslation();
  const color = institution?.color ?? "var(--faint)";

  return (
    <article className="institution-panel min-w-0 overflow-hidden rounded-3xl border border-line bg-surface">
      <header className="flex items-center gap-3 px-4 pt-4 pb-3 @2xl:px-5 @2xl:pt-5">
        {institution ? (
          <InstitutionMark name={institution.name} color={institution.color} size="lg" />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-muted">
            <Icon name="wallet" size={18} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate">{institution?.name ?? t("institutions.panel.loose")}</h2>
          {institution && BigInt(institution.cardDebt) > 0n ? (
            <p className="truncate text-xs text-muted">
              {t("institutions.panel.cardDebt")} <Money amount={institution.cardDebt} />
            </p>
          ) : null}
        </div>
        {institution ? (
          <Money amount={institution.total} className="text-lg @2xl:text-xl" />
        ) : null}
        {onEdit ? (
          <button
            type="button"
            aria-label={t("institutions.panel.edit")}
            className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-faint transition-colors hover:bg-hover hover:text-foreground"
            onClick={onEdit}
          >
            <Icon name="pencil" size={14} />
          </button>
        ) : null}
      </header>

      <ul className="px-2">
        {accounts.map((account) => (
          <li key={account.id}>
            <button
              type="button"
              onClick={() => onAccount(account)}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-hover"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">
                  {account.name || t(accountTypeLabels[account.type])}
                </span>
                {account.name ? (
                  <span className="block text-xs text-muted">{t(accountTypeLabels[account.type])}</span>
                ) : null}
              </span>
              <Money
                amount={account.balance}
                tone={account.balance.startsWith("-") ? "negative" : "plain"}
                className="text-sm"
              />
            </button>
          </li>
        ))}
        {institution && BigInt(institution.investments) > 0n ? (
          <li>
            <button
              type="button"
              onClick={onInvestments}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-hover"
            >
              <Icon name="trend" size={14} className="text-muted" />
              <span className="flex-1 text-sm">{t("shell.screens.investments")}</span>
              <Money amount={institution.investments} className="text-sm" />
            </button>
          </li>
        ) : null}
        {cards.map((card) => (
          <li key={card.id}>
            <button
              type="button"
              onClick={onCard}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-hover"
            >
              <Icon name="card" size={14} className="text-muted" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{t("institutions.panel.card", { name: cardOptionLabel(card) })}</span>
                <span className="block text-xs text-muted">
                  {t("institutions.panel.available")} <Money amount={card.available} />
                </span>
              </span>
              <span className="text-right">
                <Money amount={card.currentInvoice.remaining} className="block text-sm" />
                <span className="block text-[11px] text-faint">{t("institutions.panel.invoice")}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {onAdd ? (
        <footer className="flex gap-1 px-4 pt-1 pb-4">
          <button
            type="button"
            onClick={() => onAdd("account")}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <Icon name="plus" size={13} />
            {t("transactions.form.payWith.account")}
          </button>
          <button
            type="button"
            onClick={() => onAdd("card")}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
          >
            <Icon name="plus" size={13} />
            {t("transactions.form.card")}
          </button>
        </footer>
      ) : (
        <div className="h-3" />
      )}
    </article>
  );
}
