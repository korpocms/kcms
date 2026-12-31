import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCheckboxGroup } from "../../../../design-system/molecules/checkbox-group/mol-checkbox-group.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolSearchField } from "../../../../design-system/molecules/search-field/mol-search-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  OrgPersonGrid,
  type PersonGridPerson,
} from "../../../../design-system/organisms/person-grid/org-person-grid.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";
import type { Messages } from "./date-details-view";

/** What the user can do about taking part themselves. */
export type SignUpOffer = "none" | "sign-up" | "sign-off";

/** Why the last change of who takes part was not done. */
export type ParticipationNotice =
  | "none"
  | "failed"
  | "unknown-date"
  | "no-member"
  | "unknown-member"
  | "date-cancelled";

/** A member who takes part; without href, the name is plain text. */
export type ParticipantItem = {
  readonly memberId: string;
  readonly name: string;
  readonly href: string | undefined;
  /** Whether it is the user, who signs off instead of being removed. */
  readonly isOwn: boolean;
  readonly isRemovable: boolean;
};

/** A member to choose; who already takes part cannot be chosen again. */
export type MemberChoice = {
  readonly memberId: string;
  readonly name: string;
  readonly isParticipant: boolean;
};

/** The dialog that adds members. */
export type AddDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly dateTitle: string;
      readonly query: string;
      /** Those the query finds. */
      readonly choices:
        | { readonly kind: "loading" | "failed" | "nobody-found" }
        | {
            readonly kind: "loaded";
            readonly members: readonly MemberChoice[];
          };
      /** The chosen members, also those the query does not find. */
      readonly chosen: readonly string[];
      readonly notice: ParticipationNotice;
      readonly submitState: ButtonState;
    };

/** Who takes part in a Chargiertermin, or none until it is known. */
export type ParticipationState =
  | { readonly kind: "none" }
  | {
      readonly kind: "shown";
      readonly offer: SignUpOffer;
      readonly offerState: ButtonState;
      readonly people: readonly (ParticipantItem & {
        readonly removeState: ButtonState;
      })[];
      readonly isCancelled: boolean;
      readonly canAdd: boolean;
      readonly notice: ParticipationNotice;
      readonly dialog: AddDialog;
    };

/** Who takes part in a Chargiertermin and the ways to change it. */
export type Participation = {
  readonly state: ParticipationState;
  readonly onSignUp: () => void;
  readonly onSignOff: () => void;
  readonly onRemove: (memberId: string) => void;
  readonly onAdd: () => void;
  readonly onQueryChange: (query: string) => void;
  readonly onChosenChange: (chosen: readonly string[]) => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

type Shown = Extract<ParticipationState, { kind: "shown" }>;
type OpenDialog = Extract<AddDialog, { kind: "open" }>;

const PARTICIPANTS_GROUP = "participants";

/**
 * The section "Chargenabordnung" below the details of a Chargiertermin,
 * on its page or in a side panel, with the dialog that adds members (PRD
 * 016). The button to sign up stands among the actions of the page or the
 * panel: signUpActions().
 */
export function ParticipantsView(props: {
  participation: Participation;
}): ReactNode {
  const messages = useMessages(chargierenMessages);
  const { participation } = props;
  switch (participation.state.kind) {
    case "none":
      return null;
    case "shown":
      return (
        <TemplateEmbedded
          content={
            <>
              {notice(participation.state.notice, messages)}
              {section(participation.state, participation, messages)}
            </>
          }
          overlay={dialog(participation.state.dialog, participation, messages)}
          toast={null}
        />
      );
  }
}

type SignUpAction = {
  readonly label: string;
  readonly onPress: () => void;
  readonly state: ButtonState;
};

/**
 * The button to sign up as the main action, or to sign off as a further
 * one, for the header of the page or the footer of the side panel.
 */
export function signUpActions(
  participation: Participation,
  messages: Messages,
): {
  readonly primaryAction?: SignUpAction;
  readonly secondaryActions: readonly SignUpAction[];
} {
  const { state } = participation;
  switch (state.kind) {
    case "none":
      return { secondaryActions: [] };
    case "shown":
      switch (state.offer) {
        case "none":
          return { secondaryActions: [] };
        case "sign-up":
          return {
            primaryAction: {
              label: messages.participants.signUp,
              onPress: participation.onSignUp,
              state: state.offerState,
            },
            secondaryActions: [],
          };
        case "sign-off":
          return {
            secondaryActions: [
              {
                label: messages.participants.signOff,
                onPress: participation.onSignOff,
                state: state.offerState,
              },
            ],
          };
      }
  }
}

function section(
  state: Shown,
  participation: Participation,
  messages: Messages,
): ReactElement {
  return (
    <OrgDataSection
      title={messages.participants.title(state.people.length)}
      description={closedText(state.isCancelled, messages)}
      rows={[]}
      action={addAction(state.canAdd, participation, messages)}
      content={
        <OrgPersonGrid
          label={messages.participants.label}
          emptyText={messages.participants.empty}
          layout="divided"
          groups={[
            {
              id: PARTICIPANTS_GROUP,
              people: state.people.map((item) =>
                person(item, participation, messages),
              ),
            },
          ]}
        />
      }
    />
  );
}

function closedText(
  isCancelled: boolean,
  messages: Messages,
): string | undefined {
  switch (isCancelled) {
    case false:
      return undefined;
    case true:
      return messages.participants.closed;
  }
}

function addAction(
  canAdd: boolean,
  participation: Participation,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (canAdd) {
    case false:
      return undefined;
    case true:
      return { label: messages.participants.add, onPress: participation.onAdd };
  }
}

function person(
  item: Shown["people"][number],
  participation: Participation,
  messages: Messages,
): PersonGridPerson {
  return {
    id: item.memberId,
    name: item.name,
    href: item.href,
    pictureBadge: ownBadge(item.isOwn, messages),
    action: removeAction(item, participation, messages),
  };
}

function ownBadge(
  isOwn: boolean,
  messages: Messages,
): PersonGridPerson["pictureBadge"] {
  switch (isOwn) {
    case false:
      return undefined;
    case true:
      return {
        label: messages.participants.you,
        glyph: glyphs.user,
        tone: "primary",
      };
  }
}

function removeAction(
  item: Shown["people"][number],
  participation: Participation,
  messages: Messages,
): PersonGridPerson["action"] {
  switch (item.isRemovable) {
    case false:
      return undefined;
    case true:
      return {
        label: messages.participants.remove(item.name),
        glyph: glyphs.close,
        onPress: () => participation.onRemove(item.memberId),
        state: item.removeState,
      };
  }
}

function dialog(
  state: AddDialog,
  participation: Participation,
  messages: Messages,
): ReactNode {
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.participants.addTitle}
          description={state.dateTitle}
          notice={notice(state.notice, messages)}
          fields={
            <>
              <MolSearchField
                label={messages.participants.search}
                value={state.query}
                onChange={participation.onQueryChange}
              />
              {choices(state, participation, messages)}
            </>
          }
          submitLabel={messages.participants.addCount(state.chosen.length)}
          cancelLabel={messages.common.cancel}
          submitState={state.submitState}
          onSubmit={participation.onSubmit}
          onClose={participation.onClose}
        />
      );
  }
}

function choices(
  state: OpenDialog,
  participation: Participation,
  messages: Messages,
): ReactNode {
  switch (state.choices.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.common.loading} />;
    case "failed":
      return (
        <MolNotice tone="danger" text={messages.participants.membersFailed} />
      );
    case "nobody-found":
      return (
        <AtomText
          text={messages.participants.nobodyFound}
          font="body"
          color="muted"
          element="p"
        />
      );
    case "loaded":
      return members(
        state.choices.members,
        state.chosen,
        participation,
        messages,
      );
  }
}

function members(
  found: readonly MemberChoice[],
  chosen: readonly string[],
  participation: Participation,
  messages: Messages,
): ReactElement {
  const present = found
    .filter((member) => member.isParticipant)
    .map((member) => member.memberId);
  return (
    <MolCheckboxGroup
      label={messages.participants.members}
      options={found.map((member) => ({
        value: member.memberId,
        label: member.name,
        ...presence(member.isParticipant, messages),
      }))}
      value={[...present, ...chosen]}
      onChange={(value) =>
        participation.onChosenChange(
          value.filter((id) => !present.includes(id)),
        )
      }
    />
  );
}

function presence(
  isParticipant: boolean,
  messages: Messages,
): { detail?: string; isDisabled?: boolean } {
  switch (isParticipant) {
    case false:
      return {};
    case true:
      return { detail: messages.participants.alreadyIn, isDisabled: true };
  }
}

function notice(kind: ParticipationNotice, messages: Messages): ReactNode {
  switch (kind) {
    case "none":
      return null;
    case "failed":
      return <MolNotice tone="danger" text={messages.common.failed} />;
    case "unknown-date":
      return <MolNotice tone="danger" text={messages.common.unknownDate} />;
    case "no-member":
      return <MolNotice tone="danger" text={messages.participants.noMember} />;
    case "unknown-member":
      return (
        <MolNotice tone="danger" text={messages.participants.unknownMember} />
      );
    case "date-cancelled":
      return (
        <MolNotice tone="danger" text={messages.participants.nowCancelled} />
      );
  }
}
