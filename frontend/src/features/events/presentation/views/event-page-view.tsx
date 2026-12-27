import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import type { PageHeaderProps } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgMarkdownSection } from "../../../../design-system/organisms/markdown-section/org-markdown-section.tsx";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { eventsMessages } from "../messages/events-messages";
import { wallClock, whenText } from "./event-time";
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
 * The page of one event with when, where, and what it is (PRD 007): its
 * description beside the facts where the page is wide enough; onBack
 * leads to the events.
 */
export function EventPageView(props: {
  state: EventPageState;
  onBack: () => void;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateProfile
      header={header(props.state, props.onBack, messages)}
      {...body(props.state, messages)}
    />
  );
}

// Without a description the facts take the whole width.
function body(
  state: EventPageState,
  messages: Messages,
): { sections: ReactNode; aside?: ReactNode } {
  switch (state.kind) {
    case "loading":
    case "failed":
      return { sections: facts(state, messages) };
    case "loaded":
      switch (state.event.description.trim() === "") {
        case true:
          return { sections: facts(state, messages) };
        case false:
          return {
            sections: description(state, messages),
            aside: facts(state, messages),
          };
      }
  }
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
        leading: dateLeading(state.event, messages),
        description: whenText(state.event, messages.time),
        badges: badges(state.event, messages),
        isTitleStruck: state.event.isCancelled,
        back,
      };
  }
}

/**
 * The day an event starts, as the block before its title.
 */
function dateLeading(event: EventPageItem, messages: Messages): TitleLeading {
  const start = wallClock(event.startsAt, event.timeZone);
  return {
    kind: "date",
    day: String(start.day),
    month: messages.time.monthsShort
      .slice(start.month - 1, start.month)
      .join(""),
  };
}

/**
 * The date before the title of an event, once it has loaded, such as in
 * a side panel.
 */
export function eventLeading(
  state: EventPageState,
  messages: Messages,
): TitleLeading | undefined {
  switch (state.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      return dateLeading(state.event, messages);
  }
}

/**
 * The details of an event, such as in a side panel: the facts, then the
 * description.
 */
export function EventPageDetails(props: {
  state: EventPageState;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <>
      {facts(props.state, messages)}
      {description(props.state, messages)}
    </>
  );
}

function facts(state: EventPageState, messages: Messages): ReactNode {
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

// An event without a description shows only its facts.
function description(state: EventPageState, messages: Messages): ReactNode {
  switch (state.kind) {
    case "loading":
    case "failed":
      return null;
    case "loaded":
      switch (state.event.description.trim() === "") {
        case true:
          return null;
        case false:
          return (
            <OrgMarkdownSection
              title={messages.events.descriptionField}
              markdown={state.event.description}
              emptyText={messages.events.noDescription}
            />
          );
      }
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
