import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import type { PageHeaderProps } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { eventsMessages } from "../messages/events-messages";
import { whenText } from "./event-time";
import type { Place } from "./events-view";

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
};

/**
 * The page of an event: loading, failed, or the event.
 */
export type EventPageState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "loaded"; readonly event: EventPageItem };

type Messages = (typeof eventsMessages)["de-DE"];

/**
 * The page of one event with when, where, and what it is (PRD 007);
 * onBack leads to the events.
 */
export function EventPageView(props: {
  state: EventPageState;
  onBack: () => void;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateProfile
      header={header(props.state, props.onBack, messages)}
      sections={content(props.state, messages)}
    />
  );
}

// The page keeps its heading while the event loads or failed to load.
function header(
  state: EventPageState,
  onBack: () => void,
  messages: Messages,
): PageHeaderProps {
  const back = { label: messages.occurrences.title, onPress: onBack };
  switch (state.kind) {
    case "loading":
      return { title: messages.common.loading, back };
    case "failed":
      return { title: messages.occurrences.title, back };
    case "loaded":
      return {
        title: state.event.title,
        description: whenText(state.event, messages.time),
        badges: badges(state.event, messages),
        isTitleStruck: state.event.isCancelled,
        back,
      };
  }
}

/**
 * The details of an event, such as in a side panel.
 */
export function EventPageDetails(props: {
  state: EventPageState;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return <>{content(props.state, messages)}</>;
}

function content(state: EventPageState, messages: Messages): ReactNode {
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
    { label: messages.events.location, value: event.locationName },
    { label: messages.events.address, value: placeText(event.place, messages) },
    { label: messages.events.dressCode, value: event.dressCode },
    { label: messages.events.obligation, value: event.obligation },
    { label: messages.events.descriptionField, value: event.description },
  ].filter((row) => row.value !== "");
}

function placeText(place: Place, messages: Messages): string {
  switch (place.kind) {
    case "house":
      return messages.events.house;
    case "address":
      return place.address;
  }
}
