import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, setLocale } from "@/i18n";
import { cardOptionLabel, isThirdParty, ownerBadge, splitByOwnership, withoutThirdParty } from "./cards";

const mine = { id: "a", name: "Ourocard", ownership: "OWN" as const, ownerName: "" };
const dad = { id: "b", name: "Itaú do pai", ownership: "THIRD_PARTY" as const, ownerName: "Pai" };

describe("third-party cards", () => {
  afterEach(() => setLocale(DEFAULT_LOCALE));

  it("tells the user's cards from borrowed ones", () => {
    expect(isThirdParty(mine)).toBe(false);
    expect(isThirdParty(dad)).toBe(true);
    expect(isThirdParty(null)).toBe(false);
    expect(splitByOwnership([dad, mine])).toEqual({ own: [mine], thirdParty: [dad] });
  });

  it("names the holder in the badge, in the current language", () => {
    expect(ownerBadge(dad)).toBe("do Pai");
    expect(cardOptionLabel(dad)).toBe("Itaú do pai · do Pai");
    expect(cardOptionLabel(mine)).toBe("Ourocard");
    setLocale("en");
    expect(ownerBadge(dad)).toBe("Pai's");
  });

  it("hides entries on third-party cards when filtered", () => {
    const items = [{ id: 1, card: mine }, { id: 2, card: dad }, { id: 3, card: null }];
    expect(withoutThirdParty(items).map((item) => item.id)).toEqual([1, 3]);
  });
});
