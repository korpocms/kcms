import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  OrgRecordPanel,
  type RecordPanelAction,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { eventsMessages } from "../messages/events-messages";
import {
  EventPageDetails,
  type EventPageState,
  eventLeading,
} from "./event-page-view";

type Messages = (typeof eventsMessages)["de-DE"];

/**
 * An event in a side panel, wherever it opens, which grows into its own
 * page. Pages that change events add their actions and management.
 */
export function EventPanelView(props: {
  /** The address of the event's page, which names the open event. */
  href: string;
  page: EventPageState;
  onClose: () => void;
  onOpenPage: () => void;
  primaryAction?: RecordPanelAction;
  menu?: RecordPanelMenu;
  management?: ReactNode;
}): ReactElement {
  const messages = useMessages(eventsMessages);
  return (
    <TemplateEmbedded
      content={null}
      overlay={
        <OrgRecordPanel
          isOpen={true}
          title={panelTitle(props.page, messages)}
          leading={eventLeading(props.page, messages)}
          recordKey={props.href}
          closeLabel={messages.events.closeDetail}
          onClose={props.onClose}
          expand={{
            label: messages.occurrences.openPage,
            onExpand: props.onOpenPage,
          }}
          primaryAction={props.primaryAction}
          menu={props.menu}
        >
          <EventPageDetails state={props.page} />
          {props.management}
        </OrgRecordPanel>
      }
      toast={null}
    />
  );
}

function panelTitle(page: EventPageState, messages: Messages): string {
  switch (page.kind) {
    case "loading":
      return messages.common.loading;
    case "failed":
      return messages.occurrences.title;
    case "loaded":
      return page.event.title;
  }
}
