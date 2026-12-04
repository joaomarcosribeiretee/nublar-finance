import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calendarMonthSchema,
  cardPaymentSchema,
  cardPurchaseSchema,
  creditCardSchema,
  holderPaymentSchema,
  holderReimbursementSchema,
  type CardPurchaseInput,
} from '@nublar/validation';
import { parseBody } from '../common/parse-body';
import { assertInstitution } from '../institutions/assert-institution';
import { today } from '../common/today';
import {
  invoiceDates,
  invoiceMonthFor,
  invoiceStatus,
  splitInstallments,
  type CardCycle,
} from '../ledger/cards';
import {
  cardDebt,
  invoiceTotals,
  monthExpenseByCategory,
  type LedgerEntry,
} from '../ledger/ledger';
import { budgetStatus } from '../ledger/planning';
import { isThirdParty, type CardOwnership } from '../ledger/scope';
import { LedgerService } from '../ledger/ledger.service';
import { shiftMonth } from '../ledger/month';
import { PrismaService } from '../prisma/prisma.service';
import { RecurringService } from '../recurring/recurring.service';
import { serialize, withRelations } from '../transactions/serialize';

export type Card = CardCycle & {
  id: string;
  institutionId: string | null;
  name: string;
  limit: bigint;
  paymentAccountId: string | null;
  ownership: CardOwnership;
  ownerName: string;
  monthlyCap: bigint | null;
};

/** Months shown in a third-party card's history, the current one included. */
const HISTORY_MONTHS = 6;

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly recurring: RecurringService,
  ) {}

  async list(userId: string) {
    await this.recurring.materialize(
      userId,
      shiftMonth(today().slice(0, 7), 2),
    );
    const [cards, entries] = await Promise.all([
      this.prisma.db.creditCard.findMany({
        where: { userId },
        orderBy: { name: 'asc' },
      }),
      // Each card shows its own bill, third-party ones included; totals
      // elsewhere use the own-only scope.
      this.ledger.entries(userId, 'all'),
    ]);
    const now = today();

    return cards.map((card) => {
      const debt = cardDebt(card.id, entries);
      // The invoice that matters most: a closed one still unpaid, otherwise
      // the open one that today's purchases go into.
      const openMonth = invoiceMonthFor(now, card);
      const previous = describeInvoice(
        card,
        shiftMonth(openMonth, -1),
        entries,
        now,
      );
      const currentInvoice =
        previous.status === 'CLOSED' || previous.status === 'OVERDUE'
          ? previous
          : describeInvoice(card, openMonth, entries, now);
      return {
        ...serializeCard(card),
        debt: debt.toString(),
        available: (card.limit - debt).toString(),
        currentInvoice,
      };
    });
  }

  async create(userId: string, body: unknown) {
    const input = parseBody(creditCardSchema, body);
    await this.assertAccount(userId, input.paymentAccountId);
    await assertInstitution(this.prisma, userId, input.institutionId);
    const card = await this.prisma.db.creditCard.create({
      data: {
        userId,
        institutionId: input.institutionId ?? null,
        name: input.name,
        limit: input.limit,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        paymentAccountId: input.paymentAccountId ?? null,
        ownership: input.ownership,
        ownerName: input.ownerName,
        monthlyCap: input.monthlyCap ?? null,
      },
    });
    return serializeCard(card);
  }

  /**
   * New closing/due days apply to purchases from now on; installments
   * already billed keep the invoice they were assigned to. Switching between
   * own and third-party keeps every entry: screens recompute from the flag.
   */
  async update(userId: string, id: string, body: unknown) {
    const input = parseBody(creditCardSchema, body);
    await this.find(userId, id);
    await this.assertAccount(userId, input.paymentAccountId);
    await assertInstitution(this.prisma, userId, input.institutionId);
    const card = await this.prisma.db.creditCard.update({
      where: { id },
      data: {
        institutionId: input.institutionId,
        name: input.name,
        limit: input.limit,
        closingDay: input.closingDay,
        dueDay: input.dueDay,
        paymentAccountId: input.paymentAccountId ?? null,
        ownership: input.ownership,
        ownerName: input.ownerName,
        monthlyCap: input.monthlyCap ?? null,
      },
    });
    return serializeCard(card);
  }

  async remove(userId: string, id: string): Promise<void> {
    await this.find(userId, id);
    const [used, rules] = await Promise.all([
      this.prisma.db.transaction.count({ where: { userId, cardId: id } }),
      this.prisma.db.recurringRule.count({ where: { userId, cardId: id } }),
    ]);
    if (rules > 0) {
      throw new ConflictException(
        'Este cartão é usado por uma recorrência. Remova-a antes.',
      );
    }
    if (used > 0) {
      throw new ConflictException(
        'Este cartão tem compras ou pagamentos. Exclua-os antes de remover o cartão.',
      );
    }
    await this.prisma.db.creditCard.delete({ where: { id } });
  }

  async invoice(userId: string, id: string, rawMonth: string) {
    const parsed = calendarMonthSchema.safeParse(rawMonth);
    if (!parsed.success) {
      throw new BadRequestException('Mês deve usar AAAA-MM');
    }
    const month = parsed.data;
    const card = await this.find(userId, id);
    await this.recurring.materialize(userId, month);
    const [entries, rows] = await Promise.all([
      this.ledger.entries(userId, 'all'),
      this.prisma.db.transaction.findMany({
        where: {
          userId,
          cardId: id,
          invoiceMonth: month,
          status: { not: 'CANCELED' },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        include: withRelations,
      }),
    ]);

    const now = today();
    return {
      card: serializeCard(card),
      ...describeInvoice(card, month, entries, now),
      // Neighbouring invoices, to see how the bill moves over time.
      timeline: [-3, -2, -1, 0, 1, 2, 3, 4, 5].map((offset) => {
        const other = describeInvoice(
          card,
          shiftMonth(month, offset),
          entries,
          now,
        );
        return { month: other.month, total: other.total, status: other.status };
      }),
      // Same shape as /transactions, so each item opens the usual editor.
      items: rows.map((row) => ({
        ...serialize(row),
        purchaseId: row.purchaseId,
      })),
    };
  }

  async pay(userId: string, id: string, body: unknown) {
    const input = parseBody(cardPaymentSchema, body);
    const card = await this.find(userId, id);
    if (isThirdParty(card)) {
      throw new BadRequestException(
        'Quem paga a fatura deste cartão é o titular: marque como paga pelo titular.',
      );
    }
    await this.assertAccount(userId, input.accountId);
    const totals = invoiceTotals(
      id,
      input.invoiceMonth,
      await this.ledger.entries(userId),
    );
    const remaining = totals.total - totals.paid;
    if (remaining <= 0n) {
      throw new BadRequestException('Esta fatura já está paga');
    }
    if (input.amount > remaining) {
      throw new BadRequestException(
        `O valor passa do que falta pagar nesta fatura (${formatReais(remaining)})`,
      );
    }
    // Paying the bill settles everything on it: scheduled charges of that
    // invoice are confirmed together with the payment.
    const [payment] = await this.prisma.db.$transaction([
      this.prisma.db.transaction.create({
        data: {
          userId,
          type: 'CARD_PAYMENT',
          accountId: input.accountId,
          cardId: id,
          invoiceMonth: input.invoiceMonth,
          amount: input.amount,
          description: `Fatura ${card.name}`,
          date: new Date(`${input.date}T00:00:00.000Z`),
          source: 'MANUAL',
          status: 'POSTED',
        },
      }),
      this.prisma.db.transaction.updateMany({
        where: {
          userId,
          cardId: id,
          invoiceMonth: input.invoiceMonth,
          type: 'EXPENSE',
          status: 'PENDING',
        },
        data: { status: 'POSTED' },
      }),
    ]);
    return { id: payment.id };
  }

  /**
   * The holder of a third-party card paid its invoice. It settles the bill
   * like a payment, but from no account of the user (accountId stays null).
   */
  async markPaidByHolder(userId: string, id: string, body: unknown) {
    const input = parseBody(holderPaymentSchema, body);
    const card = await this.find(userId, id);
    if (!isThirdParty(card)) {
      throw new BadRequestException(
        'Só cartões de terceiros são pagos pelo titular',
      );
    }
    const totals = invoiceTotals(
      id,
      input.invoiceMonth,
      await this.ledger.entries(userId, 'all'),
    );
    const remaining = totals.total - totals.paid;
    if (remaining <= 0n) {
      throw new BadRequestException('Esta fatura já está paga');
    }
    const [payment] = await this.prisma.db.$transaction([
      this.prisma.db.transaction.create({
        data: {
          userId,
          type: 'CARD_PAYMENT',
          accountId: null,
          cardId: id,
          invoiceMonth: input.invoiceMonth,
          amount: remaining,
          description: `Fatura ${card.name} paga por ${card.ownerName}`,
          date: new Date(`${input.date}T00:00:00.000Z`),
          source: 'MANUAL',
          status: 'POSTED',
        },
      }),
      this.prisma.db.transaction.updateMany({
        where: {
          userId,
          cardId: id,
          invoiceMonth: input.invoiceMonth,
          type: 'EXPENSE',
          status: 'PENDING',
        },
        data: { status: 'POSTED' },
      }),
    ]);
    return { id: payment.id };
  }

  /**
   * "Devolvi ao titular": an expense on the user's account. It is not tied
   * to the card, so it is the only part of that card counted as the user's.
   */
  async reimburseHolder(userId: string, id: string, body: unknown) {
    const input = parseBody(holderReimbursementSchema, body);
    const card = await this.find(userId, id);
    if (!isThirdParty(card)) {
      throw new BadRequestException(
        'Devolução ao titular só existe em cartões de terceiros',
      );
    }
    await this.assertAccount(userId, input.accountId);
    const category = await this.prisma.db.category.findFirst({
      where: { id: input.categoryId, userId },
      select: { kind: true },
    });
    if (!category) {
      throw new NotFoundException('Categoria não encontrada');
    }
    if (category.kind !== 'EXPENSE') {
      throw new BadRequestException('Escolha uma categoria de despesa');
    }
    const created = await this.prisma.db.transaction.create({
      data: {
        userId,
        type: 'EXPENSE',
        accountId: input.accountId,
        categoryId: input.categoryId,
        amount: input.amount,
        description:
          input.description || `Devolvido a ${card.ownerName} (${card.name})`,
        date: new Date(`${input.date}T00:00:00.000Z`),
        source: 'MANUAL',
        status: 'POSTED',
      },
    });
    return { id: created.id };
  }

  /**
   * Panel of a third-party card: what was spent on the invoice of `month`
   * against the cap the user set, by category, and the last months.
   */
  async panel(userId: string, id: string, rawMonth: string) {
    const parsed = calendarMonthSchema.safeParse(rawMonth);
    if (!parsed.success) {
      throw new BadRequestException('Mês deve usar AAAA-MM');
    }
    const month = parsed.data;
    const card = await this.find(userId, id);
    await this.recurring.materialize(userId, month);
    const [entries, categories] = await Promise.all([
      this.ledger.entries(userId, 'all'),
      this.prisma.db.category.findMany({
        where: { userId },
        select: { id: true, name: true },
      }),
    ]);
    return describePanel(card, month, entries, categories);
  }

  async createPurchase(userId: string, body: unknown) {
    const input = parseBody(cardPurchaseSchema, body);
    const card = await this.assertPurchase(userId, input);
    const purchase = await this.prisma.db.$transaction(async (tx) => {
      const created = await tx.cardPurchase.create({
        data: {
          userId,
          cardId: input.cardId,
          categoryId: input.categoryId,
          description: input.description ?? '',
          amount: input.amount,
          installments: input.installments,
          date: new Date(`${input.date}T00:00:00.000Z`),
        },
      });
      await tx.transaction.createMany({
        data: installmentRows(userId, created.id, card, input),
      });
      return created;
    });
    return { id: purchase.id };
  }

  /** Re-plans every installment; simpler and safer than diffing them. */
  async updatePurchase(userId: string, id: string, body: unknown) {
    const input = parseBody(cardPurchaseSchema, body);
    await this.findPurchase(userId, id);
    const card = await this.assertPurchase(userId, input);
    await this.prisma.db.$transaction(async (tx) => {
      await tx.transaction.deleteMany({ where: { purchaseId: id } });
      await tx.cardPurchase.update({
        where: { id },
        data: {
          cardId: input.cardId,
          categoryId: input.categoryId,
          description: input.description ?? '',
          amount: input.amount,
          installments: input.installments,
          date: new Date(`${input.date}T00:00:00.000Z`),
        },
      });
      await tx.transaction.createMany({
        data: installmentRows(userId, id, card, input),
      });
    });
    return { id };
  }

  async removePurchase(userId: string, id: string): Promise<void> {
    await this.findPurchase(userId, id);
    await this.prisma.db.cardPurchase.delete({ where: { id } });
  }

  private async find(userId: string, id: string): Promise<Card> {
    const card = await this.prisma.db.creditCard.findFirst({
      where: { id, userId },
    });
    if (!card) {
      throw new NotFoundException('Cartão não encontrado');
    }
    return card;
  }

  private async findPurchase(userId: string, id: string) {
    const purchase = await this.prisma.db.cardPurchase.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!purchase) {
      throw new NotFoundException('Compra não encontrada');
    }
    return purchase;
  }

  private async assertAccount(
    userId: string,
    accountId: string | null | undefined,
  ): Promise<void> {
    if (!accountId) {
      return;
    }
    const account = await this.prisma.db.account.findFirst({
      where: { id: accountId, userId },
      select: { id: true },
    });
    if (!account) {
      throw new NotFoundException('Conta não encontrada');
    }
  }

  private async assertPurchase(
    userId: string,
    input: CardPurchaseInput,
  ): Promise<Card> {
    const [card, category] = await Promise.all([
      this.find(userId, input.cardId),
      this.prisma.db.category.findFirst({
        where: { id: input.categoryId, userId },
        select: { kind: true },
      }),
    ]);
    if (!category) {
      throw new NotFoundException('Categoria não encontrada');
    }
    if (category.kind !== 'EXPENSE') {
      throw new BadRequestException(
        'Compras no cartão usam categoria de despesa',
      );
    }
    return card;
  }
}

function formatReais(minor: bigint): string {
  const reais = (minor / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `R$ ${reais},${(minor % 100n).toString().padStart(2, '0')}`;
}

export function describeInvoice(
  card: Card,
  month: string,
  entries: LedgerEntry[],
  now: string,
) {
  const totals = invoiceTotals(card.id, month, entries);
  const dates = invoiceDates(month, card);
  const remaining = totals.total - totals.paid;
  return {
    month,
    ...dates,
    total: totals.total.toString(),
    paid: totals.paid.toString(),
    scheduled: totals.scheduled.toString(),
    remaining: (remaining > 0n ? remaining : 0n).toString(),
    status: invoiceStatus({ ...totals, ...dates, today: now }),
  };
}

function serializeCard(card: Card) {
  return {
    id: card.id,
    name: card.name,
    limit: card.limit.toString(),
    closingDay: card.closingDay,
    dueDay: card.dueDay,
    paymentAccountId: card.paymentAccountId,
    institutionId: card.institutionId,
    ownership: card.ownership,
    ownerName: card.ownerName,
    monthlyCap: card.monthlyCap?.toString() ?? null,
  };
}

/** Spending of one card on one invoice against its cap; pure, for tests. */
export function describePanel(
  card: Card,
  month: string,
  entries: LedgerEntry[],
  categories: { id: string; name: string }[],
) {
  const own = entries.filter((entry) => entry.cardId === card.id);
  const spentIn = (target: string) => invoiceTotals(card.id, target, own).total;
  const spent = spentIn(month);
  const cap = card.monthlyCap;
  const status = cap ? budgetStatus(spent, cap) : null;
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const invoiceEntries = own.filter(
    (entry) => entry.type === 'EXPENSE' && entry.invoiceMonth === month,
  );
  return {
    card: serializeCard(card),
    month,
    spent: spent.toString(),
    cap: cap?.toString() ?? null,
    remaining: status ? status.remaining.toString() : null,
    usedBps: status ? status.usedBps : null,
    status: status ? status.status : null,
    categories: monthExpenseByCategory(
      // Every charge counts by invoice month here, whatever its status.
      invoiceEntries.map((entry) => ({ ...entry, status: 'POSTED' as const })),
      month,
    ).map((group) => ({
      categoryId: group.categoryId,
      name: (group.categoryId && names.get(group.categoryId)) || null,
      amount: group.amount.toString(),
    })),
    history: Array.from({ length: HISTORY_MONTHS }, (_, index) => {
      const target = shiftMonth(month, index - (HISTORY_MONTHS - 1));
      return { month: target, spent: spentIn(target).toString() };
    }),
  };
}

export function installmentRows(
  userId: string,
  purchaseId: string,
  card: Card,
  input: CardPurchaseInput,
) {
  const firstInvoice = invoiceMonthFor(input.date, card);
  return splitInstallments(input.amount, input.installments).map(
    (amount, index) => ({
      userId,
      type: 'EXPENSE' as const,
      accountId: null,
      cardId: card.id,
      categoryId: input.categoryId,
      purchaseId,
      installmentNumber: index + 1,
      installmentCount: input.installments,
      invoiceMonth: shiftMonth(firstInvoice, index),
      amount,
      description: input.description ?? '',
      date: new Date(`${input.date}T00:00:00.000Z`),
      source: 'MANUAL' as const,
      status: 'POSTED' as const,
    }),
  );
}
