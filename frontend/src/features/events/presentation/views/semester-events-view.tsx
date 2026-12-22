import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type AgendaEntry,
  OrgAgenda,
} from "../../../../design-system/organisms/agenda/org-agenda.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { eventsMessages } from "../messages/events-messages";

/**
 * The events that took place in a semester, oldest first, each with its
 * day, YYYY-MM-DD, the address of its page, and its place, if any.
 */
export type SemesterEventsState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly events: readonly {
        readonly id: string;
        readonly date: string;
        readonly title: string;
        readonly href: string;
        readonly locationName: string;
      }[];
    };

type Messages = (typeof eventsMessages)["de-DE"];

/**
 * The events that took place in a semester, on the semester's page.
 */
export function SemesterEventsView(props: {
  state: SemesterEventsState;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={content(props.state, messages, format)}
      overlay={null}
      toast={null}
    />
  );
}

function content(
  state: SemesterEventsState,
  messages: Messages,
  format: Format,
): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.semester.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.semester.loadFailed} />;
    case "loaded":
      return (
        <OrgDataSection
          title={messages.semester.title}
          rows={[]}
          content={
            <OrgAgenda
              label={messages.semester.title}
              appearance="plain"
              emptyText={messages.semester.empty}
              entries={state.events.map((event) => agendaEntry(event, format))}
            />
          }
        />
      );
  }
}

type SemesterEvent = Extract<
  SemesterEventsState,
  { kind: "loaded" }
>["events"][number];

function agendaEntry(event: SemesterEvent, format: Format): AgendaEntry {
  // "So., 20.12." splits into the weekday and the day with its month.
  const [weekday = "", day = ""] = format
    .date(new Date(`${event.date}T00:00`), "weekday")
    .split(", ");
  return {
    id: event.id,
    weekday,
    day,
    title: event.title,
    href: event.href,
    lines: [event.locationName].filter((line) => line !== ""),
  };
}
