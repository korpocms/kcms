import { useState } from "react";
import type { FurtherDates } from "../../features/events/presentation/entry/occurrences-screen";

/**
 * Entering a new Chargiertermin from the Veranstaltungen: further offers
 * it there to those who manage Chargiertermine, and entry says whether it
 * is being entered.
 */
export function useNewChargierenDate(label: string, isAllowed: boolean) {
  const [entry, setEntry] = useState<"closed" | "open">("closed");
  const further: FurtherDates | undefined = isAllowed
    ? { create: { label, onPress: () => setEntry("open") } }
    : undefined;
  return { further, entry, close: () => setEntry("closed") };
}
