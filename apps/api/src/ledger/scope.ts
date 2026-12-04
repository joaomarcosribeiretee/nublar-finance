/**
 * What counts as the user's own money. Charges on a third-party card (a
 * card someone else holds and lends) are never the user's: they stay out of
 * dashboards, analytics, budgets, net worth, card debt, the calendar and the
 * projection. Every query feeding those screens goes through these filters,
 * so no screen can forget them. See docs/decisions/0006-cartoes-de-terceiros.md.
 */

export type CardOwnership = 'OWN' | 'THIRD_PARTY';

/** Transactions and recurring rules off any card, or on the user's own card. */
export const ownCardScope = {
  OR: [{ cardId: null }, { card: { ownership: 'OWN' as const } }],
};

/** Cards that belong to the user. */
export const ownCardsOnly = { ownership: 'OWN' as const };

export function isThirdParty(card: { ownership: CardOwnership }): boolean {
  return card.ownership === 'THIRD_PARTY';
}
