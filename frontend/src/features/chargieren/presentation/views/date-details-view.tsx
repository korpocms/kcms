import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type ClockReading,
  dayText,
  startText,
} from "../../../../core/i18n/public-api/time-text";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";

/**
 * A Chargiertermin as its page and the side panel show it. start is in
 * the time zone of the installation; empty texts are not shown.
 */
export type DateItem = {
  readonly name: string;
  readonly start: ClockReading;
  readonly isAllDay: boolean;
  readonly hostName: string;
  readonly location: string;
  readonly dressCode: string;
  readonly isCancelled: boolean;
};

/**
 * A Chargiertermin: loading, failed, or loaded.
 */
export type DateState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "loaded"; readonly date: DateItem };

export type Messages = (typeof chargierenMessages)["de-DE"];

/**
 * The details of a Chargiertermin (PRD 016), on its page or in a side
 * panel, whose title both show themselves.
 */
export function DateDetails(props: { state: DateState }): ReactElement {
  const messages = useMessages(chargierenMessages);
  return <>{details(props.state, messages)}</>;
}

function details(state: DateState, messages: Messages): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <>
          {cancelledNotice(state.date.isCancelled, messages)}
          <OrgDataSection
            title={messages.page.details}
            rows={rows(state.date, messages)}
          />
        </>
      );
  }
}

function cancelledNotice(isCancelled: boolean, messages: Messages): ReactNode {
  switch (isCancelled) {
    case false:
      return null;
    case true:
      return <MolNotice tone="info" text={messages.page.cancelledNotice} />;
  }
}

function rows(
  date: DateItem,
  messages: Messages,
): readonly { label: string; value: string }[] {
  return [
    { label: messages.page.when, value: dateWhen(date, messages) },
    { label: messages.page.host, value: date.hostName },
    { label: messages.page.location, value: date.location },
    { label: messages.page.dressCode, value: date.dressCode },
  ].filter((row) => row.value !== "");
}

/** When it starts, such as "Sa, 15.05.2027, 19 Uhr s.t."; it has no end. */
export function dateWhen(date: DateItem, messages: Messages): string {
  return `${dayText(date.start, messages.time, false)}, ${startTime(date, messages)}`;
}

function startTime(date: DateItem, messages: Messages): string {
  switch (date.isAllDay) {
    case true:
      return messages.time.allDay;
    case false:
      return startText(date.start, messages.time, false);
  }
}

/** The day as the block before the title, on the page or in a panel. */
export function dateLeading(date: DateItem, messages: Messages): TitleLeading {
  const { start } = date;
  return {
    kind: "date",
    day: String(start.day),
    month: messages.time.monthsShort
      .slice(start.month - 1, start.month)
      .join(""),
  };
}
