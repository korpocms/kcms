import type { ReactElement } from "react";
import { MolNotice } from "../../design-system/molecules/notice/mol-notice.tsx";
import {
  type LifelineEntry,
  OrgLifeline,
} from "../../design-system/organisms/lifeline/org-lifeline.tsx";
import { useMessages } from "../../core/i18n/public-api/catalog";
import { appMessages } from "./messages/app-messages";

/**
 * What happens in a section of the Zeitstrahl, with today marked by now,
 * below the notices of what failed to load.
 */
export function SectionTimeline(props: {
  entries: readonly LifelineEntry[];
  notices: readonly string[];
  now?: { readonly label: string; readonly position: number };
}): ReactElement {
  const messages = useMessages(appMessages).home;
  return (
    <OrgLifeline
      title={messages.timeline}
      notice={props.notices.map((notice) => (
        <MolNotice key={notice} tone="danger" text={notice} />
      ))}
      emptyText={messages.empty}
      entries={props.entries}
      now={props.now}
      appearance="plain"
    />
  );
}
