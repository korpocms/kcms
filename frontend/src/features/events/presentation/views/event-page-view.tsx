import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTitleMessage } from "../../../../design-system/molecules/title-message/mol-title-message.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { eventsMessages } from "../messages/events-messages";
import { whenText } from "./event-time";
import type { Place, Repetition } from "./events-view";

/**
 * An event as its page shows it. Times are UTC timestamps shown in
 * timeZone; empty texts are not shown.
 */
export type EventPageItem = {
  readonly title: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timeZone: string;
  readonly isAllDay: boolean;
  readonly locationName: string;
  readonly place: Place;
  readonly dressCode: string;
  readonly description: string;
  readonly visibility: "internal" | "public";
  readonly isCancelled: boolean;
  /** The Verbindlichkeit, empty without internal view. */
  readonly obligation: string;
  readonly repetition: Repetition;
  readonly nextDates: readonly {
    readonly startsAt: string;
    readonly endsAt: string;
    /** Cancelled by itself; a cancelled series says so once, above its dates. */
    readonly status: "takesPlace" | "cancelled";
  }[];
};

/**
 * The page of an event: loading, failed, or the event.
 */
export type EventPageState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "loaded"; readonly event: EventPageItem };

type Messages = (typeof eventsMessages)["de-DE"];

/** Where the back link leads. */
const OVERVIEW = "/app/events";

/**
 * The page of one event with when, where, and what it is (PRD 007).
 */
export function EventPageView(props: { state: EventPageState }): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateCollection
      header={
        <>
          <AtomLink label={messages.occurrences.back} href={OVERVIEW} />
          {title(props.state, messages)}
        </>
      }
      content={content(props.state, messages)}
    />
  );
}

function title(state: EventPageState, messages: Messages): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="line" label={messages.common.loading} />;
    case "failed":
      return null;
    case "loaded":
      return (
        <MolTitleMessage
          title={state.event.title}
          titleElement="h1"
          isTitleStruck={state.event.isCancelled}
          message={whenText(state.event, messages.time)}
          badges={badges(state.event, messages)}
        />
      );
  }
}

/**
 * The details of an event, such as in a side panel; with action, its
 * section offers that action, such as changing the event.
 */
export function EventPageDetails(props: {
  state: EventPageState;
  action?: { label: string; onPress: () => void };
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return <>{content(props.state, messages, props.action)}</>;
}

function content(
  state: EventPageState,
  messages: Messages,
  action?: { label: string; onPress: () => void },
): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.loadFailed} />;
    case "loaded":
      return (
        <OrgDataSection
          title={messages.events.details}
          rows={rows(state.event, messages)}
          action={action}
        />
      );
  }
}

function badges(
  event: EventPageItem,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  return [
    ...cancelled(event.isCancelled, messages),
    ...visibility(event.visibility, messages),
  ];
}

function cancelled(
  isCancelled: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (isCancelled) {
    case false:
      return [];
    case true:
      return [{ label: messages.events.cancelledBadge, tone: "danger" }];
  }
}

function visibility(
  value: EventPageItem["visibility"],
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (value) {
    case "public":
      return [{ label: messages.events.publicBadge, tone: "primary" }];
    case "internal":
      return [{ label: messages.occurrences.internalBadge, tone: "neutral" }];
  }
}

function rows(
  event: EventPageItem,
  messages: Messages,
): readonly { label: string; value: string }[] {
  return [
    { label: messages.events.when, value: whenText(event, messages.time) },
    {
      label: messages.events.repetition,
      value: repetitionText(event.repetition, messages),
    },
    {
      label: messages.occurrences.nextDates,
      value: event.nextDates
        .map((next) => nextDateText(next, event, messages))
        .join("; "),
    },
    { label: messages.events.location, value: event.locationName },
    { label: messages.events.address, value: placeText(event.place, messages) },
    { label: messages.events.dressCode, value: event.dressCode },
    { label: messages.events.obligation, value: event.obligation },
    { label: messages.events.descriptionField, value: event.description },
  ].filter((row) => row.value !== "");
}

function repetitionText(repetition: Repetition, messages: Messages): string {
  switch (repetition.kind) {
    case "none":
      return "";
    case "repeats":
      return messages.events.repetitionText(
        repetition.frequency,
        repetition.interval,
        repetition.until.split("-").reverse().join("."),
      );
  }
}

function placeText(place: Place, messages: Messages): string {
  switch (place.kind) {
    case "house":
      return messages.events.house;
    case "address":
      return place.address;
  }
}

/** A next date, marked when it is cancelled by itself. */
function nextDateText(
  next: EventPageItem["nextDates"][number],
  event: EventPageItem,
  messages: Messages,
): string {
  const when = whenText(
    {
      startsAt: next.startsAt,
      endsAt: next.endsAt,
      timeZone: event.timeZone,
      isAllDay: event.isAllDay,
    },
    messages.time,
  );
  switch (next.status) {
    case "takesPlace":
      return when;
    case "cancelled":
      return `${when} (${messages.events.cancelledBadge})`;
  }
}
