import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { membersMessages } from "../messages/members-messages";

/**
 * What the profile page shows: loading, failed, no member linked to the
 * caller's account, or the member's name and status.
 */
export type ProfileState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "no-own-member" }
  /** No such member, or one the caller may not see. */
  | { readonly kind: "not-found" }
  | {
      readonly kind: "loaded";
      readonly name: string;
      readonly status:
        | { readonly kind: "none" }
        | { readonly kind: "named"; readonly name: string };
    };

type Messages = (typeof membersMessages)["de-DE"];

type Props = {
  state: ProfileState;
  sections: ReactNode;
  /** Goes back to the people of the association. */
  onBack: () => void;
};

/**
 * A member's profile: the name and status, then the sections of the
 * features, which the page never looks into. Each section brings its own
 * edit button and popup.
 */
export function ProfileView(props: Props): ReactElement {
  const messages = useMessages(membersMessages);
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return (
        <TemplateProfile
          header={null}
          sections={
            <AtomSkeleton shape="block" label={messages.common.loading} />
          }
        />
      );
    case "failed":
      return (
        <TemplateProfile
          header={null}
          sections={
            <MolNotice tone="danger" text={messages.common.loadFailed} />
          }
        />
      );
    case "no-own-member":
      return (
        <TemplateProfile
          header={null}
          sections={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.profile.notLinkedTitle}
              message={messages.profile.notLinkedMessage}
            />
          }
        />
      );
    case "not-found":
      return (
        <TemplateCenteredContent
          content={
            <OrgEmptyState
              glyph={glyphs.info}
              title={messages.profile.notFoundTitle}
              message={messages.profile.notFoundMessage}
              action={{ label: messages.profile.back, onPress: props.onBack }}
            />
          }
        />
      );
    case "loaded":
      return (
        <TemplateProfile
          header={
            <OrgPageHeader
              title={state.name}
              description={statusText(state.status, messages)}
              secondaryActions={[
                { label: messages.profile.back, onPress: props.onBack },
              ]}
            />
          }
          sections={props.sections}
        />
      );
  }
}

function statusText(
  status: Extract<ProfileState, { kind: "loaded" }>["status"],
  messages: Messages,
): string {
  switch (status.kind) {
    case "none":
      return messages.profile.noStatus;
    case "named":
      return status.name;
  }
}
