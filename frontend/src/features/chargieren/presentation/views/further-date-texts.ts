import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { chargierenMessages } from "../messages/chargieren-messages";
import type { Messages } from "./date-details-view";

/**
 * What a list says about who takes part: that the user does or did, or
 * else how many. A cancelled Chargiertermin only says that it is.
 */
export type Attendance =
  | { readonly kind: "cancelled" }
  | { readonly kind: "takes-part" }
  | { readonly kind: "took-part" }
  | { readonly kind: "others"; readonly count: number }
  | { readonly kind: "nobody" };

/**
 * What a calendar page of another feature writes about Chargiertermine
 * (PRD 016).
 */
export type FurtherDateTexts = {
  readonly filterLabels: {
    readonly menu: string;
    readonly all: string;
    readonly events: string;
    readonly further: string;
  };
  readonly emptyText: string;
  readonly failedText: string;
  /** What the tick on the user's own ones means. */
  readonly markLabel: string;
  /** Who takes part in one, as its badge. */
  readonly badge: (attendance: Attendance) => {
    readonly label: string;
    readonly tone: BadgeToneRole;
  };
};

export function useFurtherDateTexts(): FurtherDateTexts {
  const messages = useMessages(chargierenMessages);
  const texts = messages.list;
  return {
    filterLabels: {
      menu: texts.filter,
      all: texts.all,
      events: texts.eventsOnly,
      further: texts.datesOnly,
    },
    emptyText: texts.empty,
    failedText: texts.loadFailed,
    markLabel: texts.takesPart,
    badge: (attendance) => attendanceBadge(attendance, messages),
  };
}

function attendanceBadge(
  attendance: Attendance,
  messages: Messages,
): { readonly label: string; readonly tone: BadgeToneRole } {
  switch (attendance.kind) {
    case "cancelled":
      return { label: messages.page.cancelledBadge, tone: "neutral" };
    case "takes-part":
      return { label: messages.list.takesPart, tone: "primary" };
    case "took-part":
      return { label: messages.list.tookPart, tone: "primary" };
    case "others":
      return {
        label: messages.list.participants(attendance.count),
        tone: "neutral",
      };
    case "nobody":
      return { label: messages.list.nobody, tone: "neutral" };
  }
}
