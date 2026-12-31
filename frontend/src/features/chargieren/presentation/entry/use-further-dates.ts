import { useState } from "react";
import type {
  DateListEntry,
  DayRangeEntry,
} from "../../domain/public-api/chargieren-facade";
import { furtherDatesRead } from "../view-models/chargieren-queries";
import { attendancesOf, isPast } from "../view-models/further-date";
import {
  type FurtherDateTexts,
  useFurtherDateTexts,
} from "../views/further-date-texts";
import { useChargierenFacade } from "./chargieren-facade-context";

/**
 * The Chargiertermine for a calendar page of another feature: how it
 * loads them and what it writes, and which one is open in the DatePanel
 * beside it. dateHref is the address of the page of one. The calendar
 * page must show them only to those who may see them.
 */
export function useFurtherDates(dateHref: (slug: string) => string) {
  const facade = useChargierenFacade();
  const texts = useFurtherDateTexts();
  const [openSlug, setOpenSlug] = useState<string>();
  const onClose = () => setOpenSlug(undefined);
  return {
    openSlug,
    onClose,
    dates: {
      read: (range: DayRangeEntry) =>
        furtherDatesRead(facade, range, (list) =>
          furtherDateList(list, new Date().toISOString(), texts, dateHref),
        ),
      filterLabels: texts.filterLabels,
      emptyText: texts.emptyText,
      failedText: texts.failedText,
      openHref: openSlug === undefined ? undefined : dateHref(openSlug),
      onOpen: setOpenSlug,
      onClose,
    },
  };
}

function furtherDateList(
  list: DateListEntry,
  now: string,
  texts: FurtherDateTexts,
  dateHref: (slug: string) => string,
) {
  return {
    timeZone: list.timeZone,
    firstDay: list.firstDay,
    lastDay: list.lastDay,
    dates: list.dates.map((date) => {
      const isDatePast = isPast(date, list.timeZone, now);
      return {
        id: date.id,
        slug: date.slug,
        date: date.date,
        href: dateHref(date.slug),
        title: date.name,
        organizer: date.host?.name ?? "",
        startsAt: date.startsAt,
        isAllDay: date.isAllDay,
        locationName: date.location,
        dressCode: date.dressCode,
        badges: attendancesOf(date, isDatePast).map(texts.badge),
        markLabel: date.isParticipant ? texts.markLabel : undefined,
        isCancelled: date.isCancelled,
        isPast: isDatePast,
      };
    }),
  };
}
