import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type ClockReading,
  dateText,
} from "../../../../core/i18n/public-api/time-text";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import {
  type DateSectionEntry,
  OrgDateSection,
} from "../../../../design-system/organisms/date-section/org-date-section.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";
import type { Messages } from "./date-details-view";

/** A Chargiertermin as the page of its host lists it. */
export type VisitItem = {
  readonly id: string;
  readonly href: string;
  readonly day: Pick<ClockReading, "year" | "month" | "day">;
  readonly name: string;
  readonly participantCount: number;
  readonly isCancelled: boolean;
  readonly isPast: boolean;
};

/** The visits to a host, newest first: loading, failed, or loaded. */
export type VisitsState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "loaded"; readonly visits: readonly VisitItem[] };

/**
 * "Unsere Besuche" on the page of a host (PRD 016): every Chargiertermin
 * there with how many took part. The day of a past one is set back; a
 * cancelled one is crossed out.
 */
export function VisitsView(props: { state: VisitsState }): ReactElement {
  const messages = useMessages(chargierenMessages);
  return (
    <TemplateEmbedded
      content={section(props.state, messages)}
      overlay={null}
      toast={null}
    />
  );
}

function section(state: VisitsState, messages: Messages): ReactElement {
  switch (state.kind) {
    case "loading":
      return (
        <OrgDateSection
          title={messages.visits.title}
          entries={[]}
          emptyText={messages.visits.empty}
          loadingLabel={messages.common.loading}
        />
      );
    case "failed":
      return (
        <OrgDataSection
          title={messages.visits.title}
          rows={[]}
          content={
            <MolNotice tone="danger" text={messages.common.loadFailed} />
          }
        />
      );
    case "loaded":
      return (
        <OrgDateSection
          title={messages.visits.title}
          entries={state.visits.map((visit) => entry(visit, messages))}
          emptyText={messages.visits.empty}
        />
      );
  }
}

function entry(visit: VisitItem, messages: Messages): DateSectionEntry {
  return {
    id: visit.id,
    date: dateText(visit.day),
    title: visit.name,
    href: visit.href,
    note: messages.visits.participants(visit.participantCount),
    badges: badges(visit.isCancelled, messages),
    isStruck: visit.isCancelled,
    isMuted: visit.isPast,
  };
}

function badges(
  isCancelled: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (isCancelled) {
    case false:
      return [];
    case true:
      return [{ label: messages.page.cancelledBadge, tone: "neutral" }];
  }
}
