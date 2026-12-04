import { isThirdParty, ownerBadge } from "@/lib/cards";
import type { CardOwnership } from "@/lib/queries";

/** "do Pai": marks a third-party card and everything charged to it. */
export function OwnerBadge({
  card,
  className = "",
}: {
  card: { ownership: CardOwnership; ownerName: string } | null | undefined;
  className?: string;
}) {
  if (!card || !isThirdParty(card)) {
    return null;
  }
  return (
    <span
      className={`shrink-0 rounded-full bg-transfer/10 px-2 py-0.5 text-[10px] font-medium text-transfer ${className}`}
    >
      {ownerBadge(card)}
    </span>
  );
}
