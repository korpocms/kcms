import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgPersonGrid } from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { affiliationsMessages } from "../messages/affiliations-messages";
import { type AffiliationPeriod, periodText } from "./affiliation-period-text";

/**
 * What the list says about a membership: the latest Station and the time
 * it covers, only the time once it ended, or nothing without a Station.
 */
export type MemberStanding =
  | { readonly kind: "unknown" }
  | {
      readonly kind: "current";
      readonly step: string;
      readonly period: AffiliationPeriod;
    }
  | { readonly kind: "former"; readonly period: AffiliationPeriod };

/** A member as the page of an organization lists them. */
export type OrganizationMemberItem = {
  readonly memberId: string;
  readonly name: string;
  readonly href: string;
  readonly standing: MemberStanding;
};

/** The members, former memberships last: loading, failed, or loaded. */
export type OrganizationMembersState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly members: readonly OrganizationMemberItem[];
    };

type Messages = (typeof affiliationsMessages)["de-DE"];

const MEMBERS_GROUP = "members";

/**
 * "Unsere Mitglieder" on the page of an organization (PRD 017): the own
 * members who belong to it, each leading to their profile.
 */
export function OrganizationMembersView(props: {
  state: OrganizationMembersState;
}): ReactElement {
  const messages = useMessages(affiliationsMessages);
  return (
    <TemplateEmbedded
      content={
        <OrgDataSection
          title={messages.members.title}
          rows={[]}
          content={content(props.state, messages)}
        />
      }
      overlay={null}
      toast={null}
    />
  );
}

function content(
  state: OrganizationMembersState,
  messages: Messages,
): ReactElement {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.members.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.members.loadFailed} />;
    case "loaded":
      return (
        <OrgPersonGrid
          label={messages.members.title}
          emptyText={messages.members.empty}
          layout="list"
          groups={[
            {
              id: MEMBERS_GROUP,
              people: state.members.map((member) => ({
                id: member.memberId,
                name: member.name,
                href: member.href,
                detail: detail(member.standing, messages),
              })),
            },
          ]}
        />
      );
  }
}

function detail(
  standing: MemberStanding,
  messages: Messages,
): string | undefined {
  switch (standing.kind) {
    case "unknown":
      return undefined;
    case "current":
      return messages.members.detail(
        standing.step,
        periodText(standing.period, messages),
      );
    case "former":
      return messages.members.former(periodText(standing.period, messages));
  }
}
