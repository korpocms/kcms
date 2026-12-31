import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { TitleLeading } from "../../../../design-system/organisms/page-header/org-title-leading.tsx";
import {
  OrgRecordPanel,
  type RecordPanelAction,
  type RecordPanelMenu,
} from "../../../../design-system/organisms/record-panel/org-record-panel.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { chargierenMessages } from "../messages/chargieren-messages";
import {
  DateDetails,
  type DateState,
  type HostMark,
  dateLeading,
  type Messages,
} from "./date-details-view";
import { DateEditorView, type DateForm } from "./date-editor-view";
import { type DateManagement, deleteNotice } from "./date-page-view";
import {
  type Participation,
  ParticipantsView,
  signUpActions,
} from "./participants-view";

type Props = {
  /** The address of its page, which names the open Chargiertermin. */
  href: string;
  state: DateState;
  hostMark: HostMark;
  management: DateManagement;
  participation: Participation;
  onClose: () => void;
  onOpenPage: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onFormChange: (form: DateForm) => void;
  onDialogSubmit: () => void;
  onDialogClose: () => void;
};

/**
 * A Chargiertermin in a side panel, which grows into its own page; for
 * those who manage Chargiertermine also the actions that change it.
 */
export function DatePanelView(props: Props): ReactElement {
  const messages = useMessages(chargierenMessages);
  return (
    <TemplateEmbedded
      content={null}
      overlay={
        <>
          <OrgRecordPanel
            isOpen={true}
            title={title(props.state, messages)}
            leading={leading(props.state, messages)}
            recordKey={props.href}
            closeLabel={messages.panel.close}
            onClose={props.onClose}
            expand={{
              label: messages.panel.openPage,
              onExpand: props.onOpenPage,
            }}
            {...footer(props, messages)}
            menu={menu(props, messages)}
          >
            {deleteNotice(props.management, messages)}
            <DateDetails state={props.state} hostMark={props.hostMark} />
            <ParticipantsView participation={props.participation} />
          </OrgRecordPanel>
          {editor(props)}
        </>
      }
      toast={null}
    />
  );
}

function title(state: DateState, messages: Messages): string {
  switch (state.kind) {
    case "loading":
      return messages.common.loading;
    case "failed":
      return messages.page.details;
    case "loaded":
      return state.date.name;
  }
}

function leading(
  state: DateState,
  messages: Messages,
): TitleLeading | undefined {
  switch (state.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "loaded":
      return dateLeading(state.date, messages);
  }
}

/** Signing up is the main action and changing secondary, as on the page. */
function footer(
  props: Props,
  messages: Messages,
): {
  readonly primaryAction?: RecordPanelAction;
  readonly secondaryActions: readonly RecordPanelAction[];
} {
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
      };
  }
}

function menu(props: Props, messages: Messages): RecordPanelMenu | undefined {
  switch (props.management.kind) {
    case "none":
      return undefined;
    case "manage":
      return {
        label: messages.page.actions(title(props.state, messages)),
        actions: [
          {
            label: messages.common.delete,
            onPress: props.onDelete,
            isDanger: true,
          },
        ],
      };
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
