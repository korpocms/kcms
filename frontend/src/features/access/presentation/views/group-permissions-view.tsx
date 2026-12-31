import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgNameList } from "../../../../design-system/organisms/name-list/org-name-list.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * The permissions of one source, such as the members feature, in catalog
 * order.
 */
export type PermissionSection = {
  readonly source: string;
  readonly permissions: readonly {
    readonly name: string;
    readonly label: string;
    readonly description: string;
    readonly isSelected: boolean;
    /** Whether a selected permission includes it, which one. */
    readonly inclusion:
      | { readonly kind: "none" }
      | { readonly kind: "included"; readonly by: string };
  }[];
};

/**
 * The permissions in the open panel: loading, failed, or loaded.
 */
export type PermissionsContent =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "loaded";
      readonly sections: readonly PermissionSection[];
    };

/**
 * The labels of the permissions a group grants, in catalog order, while
 * they load, or that they failed to load.
 */
export type GrantedPermissions =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | { readonly kind: "loaded"; readonly labels: readonly string[] };

/**
 * What a group's permissions show: the granted ones, the host's
 * description of who gets them in addition to their others, the panel
 * while it is open, and the toast of the last save, which stays after
 * the panel closed.
 */
export type GroupPermissionsState = {
  readonly granted: GrantedPermissions;
  readonly description: string;
  /** Whether the permissions can be changed here. */
  readonly editing: "allowed" | "locked";
  readonly panel:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly groupName: string;
        readonly content: PermissionsContent;
        readonly notice: "none" | "unknown-permission" | "failed";
        readonly submitState: ButtonState;
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number; readonly name: string };
};

type Messages = (typeof accessMessages)["de-DE"]["groupPermissions"];

type Props = {
  state: GroupPermissionsState;
  onEdit: () => void;
  onToggle: (name: string, isSelected: boolean) => void;
  onSubmit: () => void;
  onClose: () => void;
};

/**
 * The permissions a group grants in addition to its holders' others, as
 * a section of the host's screen, a side panel with one checkbox per
 * permission it can grant, grouped by the feature that declares it, and
 * the toast after saving.
 */
export function GroupPermissionsView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).groupPermissions;
  return (
    <TemplateEmbedded
      content={section(props, messages)}
      overlay={panel(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function section(props: Props, messages: Messages): ReactNode {
  const list = {
    title: messages.section,
    description: props.state.description,
    emptyText: messages.none,
  };
  const granted = props.state.granted;
  switch (granted.kind) {
    case "loading":
      return (
        <OrgNameList {...list} items={[]} loadingLabel={messages.loading} />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <OrgNameList
          {...list}
          items={granted.labels.map((name) => ({ name }))}
          action={editAction(props, messages)}
        />
      );
  }
}

function panel(props: Props, messages: Messages): ReactNode {
  const panelState = props.state.panel;
  switch (panelState.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          presentation="side-panel"
          title={messages.title(panelState.groupName)}
          description={props.state.description}
          notice={notice(panelState.notice, messages)}
          fields={fields(panelState.content, props.onToggle, messages)}
          submitLabel={messages.save}
          cancelLabel={messages.cancel}
          submitState={panelState.submitState}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
        />
      );
  }
}

function fields(
  content: PermissionsContent,
  onToggle: Props["onToggle"],
  messages: Messages,
): ReactNode {
  switch (content.kind) {
    case "loading":
      return <AtomText text={messages.loading} font="body" color="muted" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return content.sections.map((section) => [
        <AtomText
          key={section.source}
          text={sourceName(section.source, messages)}
          font="label"
          element="h3"
        />,
        ...section.permissions.map((permission) =>
          checkbox(permission, onToggle, messages),
        ),
      ]);
  }
}

/** An included permission shows as selected, and only its includer unselects it. */
function checkbox(
  permission: PermissionSection["permissions"][number],
  onToggle: Props["onToggle"],
  messages: Messages,
): ReactElement {
  switch (permission.inclusion.kind) {
    case "none":
      return (
        <MolCheckboxField
          key={permission.name}
          label={permission.label}
          hint={permission.description}
          isSelected={permission.isSelected}
          onChange={(isSelected) => onToggle(permission.name, isSelected)}
        />
      );
    case "included":
      return (
        <MolCheckboxField
          key={permission.name}
          label={permission.label}
          hint={messages.includedIn(
            permission.description,
            permission.inclusion.by,
          )}
          isSelected={true}
          isDisabled={true}
          onChange={(isSelected) => onToggle(permission.name, isSelected)}
        />
      );
  }
}

/** The heading of a source; an unknown one shows its prefix as it is. */
function sourceName(source: string, messages: Messages): string {
  switch (source) {
    case "members":
    case "semesters":
    case "registration":
    case "kartellverband":
    case "bierfamilie":
    case "affiliations":
    case "notfallkontakte":
    case "photos":
    case "circulars":
    case "distributionLists":
    case "access":
      return messages.sources[source];
  }
  return source;
}

function notice(
  kind: "none" | "unknown-permission" | "failed",
  messages: Messages,
): ReactNode {
  switch (kind) {
    case "none":
      return null;
    case "unknown-permission":
      return <MolNotice tone="danger" text={messages.unknownPermission} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function toastState(
  toast: GroupPermissionsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved(toast.name),
      };
  }
}

function editAction(
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  switch (props.state.editing) {
    case "allowed":
      return { label: messages.edit, onPress: props.onEdit };
    case "locked":
      return undefined;
  }
}
