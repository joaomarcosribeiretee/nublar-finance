import { t } from "@/i18n";
import type { CardOwnership, CardRef } from "@/lib/queries";

type Owned = { ownership: CardOwnership; ownerName: string };

/** Someone else's card the user borrows; its spending is never the user's. */
export function isThirdParty(card: Owned | null | undefined): boolean {
  return card?.ownership === "THIRD_PARTY";
}

/** "do Pai" — the badge shown next to a third-party card or its entries. */
export function ownerBadge(card: Owned): string {
  return t("cards.thirdParty.badge", { owner: card.ownerName });
}

/** Own cards first, as the API orders them, then the third-party ones. */
export function splitByOwnership<T extends Owned>(cards: T[]): { own: T[]; thirdParty: T[] } {
  return {
    own: cards.filter((card) => !isThirdParty(card)),
    thirdParty: cards.filter((card) => isThirdParty(card)),
  };
}

/** Transactions list filter: hides entries charged to third-party cards. */
export function withoutThirdParty<T extends { card: CardRef | null }>(items: T[]): T[] {
  return items.filter((item) => !isThirdParty(item.card));
}

/** Card name for a picker: "Ourocard · do Pai" for a third-party card. */
export function cardOptionLabel(card: Owned & { name: string }): string {
  return isThirdParty(card) ? `${card.name} · ${ownerBadge(card)}` : card.name;
}
