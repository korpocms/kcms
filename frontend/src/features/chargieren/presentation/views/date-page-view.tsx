import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import type { PageHeaderProps } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";
import {
  DateDetails,
  type DateState,
  type HostMark,
  dateLeading,
  dateWhen,
  type Messages,
} from "./date-details-view";
import {
  type DateEditorState,
  DateEditorView,
  type DateForm,
  notice,
} from "./date-editor-view";
import {
  type Participation,
  ParticipantsView,
  signUpActions,
} from "./participants-view";

/** The dialogs of the page, for those who manage Chargiertermine. */
export type DateManagement =
  | { readonly kind: "none" }
  | { readonly kind: "manage"; readonly editor: DateEditorState };

type Props = {
  state: DateState;
  hostMark: HostMark;
  management: DateManagement;
  participation: Participation;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onFormChange: (form: DateForm) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * The page of one Chargiertermin with when, where, who hosts it, and who
 * takes part (PRD 016); onBack leads to the Veranstaltungen.
 */
export function DatePageView(props: Props): ReactElement {
  const messages = useMessages(chargierenMessages);
  return (
    <TemplateProfile
      header={header(props, messages)}
      sections={
        <>
          {deleteNotice(props.management, messages)}
          <DateDetails state={props.state} hostMark={props.hostMark} />
          <ParticipantsView participation={props.participation} />
          {editor(props)}
        </>
      }
    />
  );
}

// The page keeps its heading while the date loads or failed to load.
function header(props: Props, messages: Messages): PageHeaderProps {
  const back = { label: messages.page.back, onPress: props.onBack };
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return { title: messages.common.loading, back };
    case "failed":
      return { title: messages.page.details, back };
    case "loaded":
      return {
        title: state.date.name,
        leading: dateLeading(state.date, messages),
        description: dateWhen(state.date, messages),
        badges: badges(state.date.isCancelled, messages),
        isTitleStruck: state.date.isCancelled,
        back,
        ...actions(state.date.name, props, messages),
      };
  }
}

function badges(
  isCancelled: boolean,
  messages: Messages,
): readonly { label: string; tone: BadgeToneRole }[] {
  switch (isCancelled) {
    case false:
      return [];
    case true:
      return [{ label: messages.page.cancelledBadge, tone: "danger" }];
  }
}

/**
 * Signing up is the main action. Changing is secondary on the page;
 * deleting stands behind the menu.
 */
function actions(
  name: string,
  props: Props,
  messages: Messages,
): Pick<PageHeaderProps, "primaryAction" | "secondaryActions" | "menu"> {
  const signUp = signUpActions(props.participation, messages);
  switch (props.management.kind) {
    case "none":
      return signUp;
    case "manage":
      return {
        ...signUp,
        secondaryActions: [
          { label: messages.common.edit, onPress: props.onEdit },
          ...signUp.secondaryActions,
        ],
        menu: {
          label: messages.page.actions(name),
          groups: [
            [
              {
                id: "delete",
                label: messages.common.delete,
                onAction: props.onDelete,
                appearance: "danger",
              },
            ],
          ],
        },
      };
  }
}

/** Why deleting failed, on the page or in a panel. */
export function deleteNotice(
  management: DateManagement,
  messages: Messages,
): ReactNode {
  switch (management.kind) {
    case "none":
      return null;
    case "manage":
      switch (management.editor.dialog.kind) {
        case "none":
        case "delete":
          return notice(management.editor.notice, messages);
        case "create":
        case "edit":
          return null;
      }
  }
}

function editor(props: Props): ReactNode {
  switch (props.management.kind) {
    case "none":
      return null;
    case "manage":
      return (
        <DateEditorView
          state={props.management.editor}
          onFormChange={props.onFormChange}
          onSubmit={props.onDialogSubmit}
          onClose={props.onDialogClose}
        />
      );
  }
}
