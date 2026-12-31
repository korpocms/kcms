import { useState } from "react";
import { useFurtherDates } from "../../features/chargieren/presentation/entry/use-further-dates";
import type { FurtherDates } from "../../features/events/presentation/entry/occurrences-screen";
import { type EventsFilterStore, useEventsFilter } from "./events-filter";
import { chargierenDateHref } from "./navigation";

/**
 * The Chargiertermine on the Veranstaltungen: further shows them there to
 * those who see them and offers a new one, labelled createLabel, to those
 * who manage them. openSlug is the one open in the side panel, and entry
 * says whether a new one is being entered.
 */
export function useChargierenDates(
  user: {
    readonly seesChargieren: boolean;
    readonly managesChargieren: boolean;
  },
  filter: EventsFilterStore,
  createLabel: string,
) {
  const [entry, setEntry] = useState<"closed" | "open">("closed");
  const shownFilter = useEventsFilter(filter);
  const { dates, openSlug, onClose } = useFurtherDates(chargierenDateHref);
  const further: FurtherDates = {
    ...dates,
    filter: shownFilter,
    onFilterChange: filter.set,
    create: user.managesChargieren
      ? { label: createLabel, onPress: () => setEntry("open") }
      : undefined,
  };
  return {
    further: user.seesChargieren ? further : undefined,
    openSlug,
    onClosePanel: onClose,
    entry,
    onCloseEntry: () => setEntry("closed"),
  };
}
