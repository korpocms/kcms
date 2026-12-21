import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import type { PageHeaderAction } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { membersMessages } from "../messages/members-messages";

/**
 * Whether the profile shows as others see it, or with the edit buttons of
 * the sections the caller may change (ADR 036).
 */
export type PageMode = "viewing" | "editing";

/**
 * What the profile page shows: loading, failed, no member linked to the
 * caller's account, or the member with the action that switches between
 * viewing and editing, if the caller may edit.
 */
export type ProfileState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "no-own-member" }
  | {
      readonly kind: "loaded";
      readonly name: string;
      readonly status:
        | { readonly kind: "none" }
        | { readonly kind: "named"; readonly name: string };
      readonly action:
        | { readonly kind: "none" }
        | { readonly kind: "edit" }
        | { readonly kind: "done" };
    };

type Messages = (typeof membersMessages)["de-DE"];

type Props = {
  state: ProfileState;
  sections: ReactNode;
  onEdit: () => void;
  onDone: () => void;
};

/**
 * A member's profile: the name and status, then the sections of the
 * features, which the page never looks into.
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
    case "loaded":
      return (
        <TemplateProfile
          header={
            <OrgPageHeader
              title={state.name}
              description={statusText(state.status, messages)}
              primaryAction={action(state.action, props, messages)}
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

function action(
  action: Extract<ProfileState, { kind: "loaded" }>["action"],
  props: Props,
  messages: Messages,
): PageHeaderAction | undefined {
  switch (action.kind) {
    case "none":
      return undefined;
    case "edit":
      return { label: messages.profile.edit, onPress: props.onEdit };
    case "done":
      return { label: messages.profile.done, onPress: props.onDone };
  }
}
