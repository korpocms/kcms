import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { AtomQrCode } from "../../../../design-system/atoms/qr-code/atom-qr-code.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolCopyButton } from "../../../../design-system/molecules/copy-button/mol-copy-button.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DescriptionListRow,
  OrgDescriptionList,
} from "../../../../design-system/organisms/description-list/org-description-list.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * A device as the list shows it.
 */
export type DeviceEntry = {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly lastUse:
    | { readonly kind: "never" }
    | { readonly kind: "used"; readonly at: Date };
};

/**
 * The dialog over the section: naming a new device, the login of the
 * created one, which shows only this once, or asking before a device is
 * revoked.
 */
export type DevicesDialog =
  | { readonly kind: "closed" }
  | {
      readonly kind: "naming";
      readonly name: string;
      readonly problem:
        | "none"
        | "missing"
        | "invalid"
        | "too-many-devices"
        | "failed";
    }
  | {
      readonly kind: "created";
      readonly name: string;
      readonly host: string;
      readonly username: string;
      readonly password: string;
      readonly davx5Link: string;
      readonly filesAddress: string;
    }
  | {
      readonly kind: "revoking";
      readonly name: string;
      readonly notice: "none" | "failed";
    };

/**
 * What the devices section shows.
 */
export type DevicesState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly devices: readonly DeviceEntry[];
        readonly isLimitReached: boolean;
      };
  readonly dialog: DevicesDialog;
  readonly busy: ButtonState;
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "removed"; readonly key: number; readonly name: string };
};

type Messages = (typeof accessMessages)["de-DE"]["devices"];

type Props = {
  state: DevicesState;
  /** Whether the devices get the contacts too, not only the calendar. */
  syncsContacts: boolean;
  /** Whether the devices may open the Dateiablage too. */
  mountsFiles: boolean;
  onAdd: () => void;
  onNameChange: (name: string) => void;
  onCreate: () => void;
  onRevoke: (id: string) => void;
  onRevokeConfirm: () => void;
  onClose: () => void;
};

/**
 * The devices that sync the calendar and, for those who may, the contacts
 * (ADR 046) or open the Dateiablage (ADR 052), each with a password of its
 * own, as a section of the host's screen.
 */
export function DevicesView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).devices;
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={content(props, messages, format)}
      overlay={overlay(props, messages)}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return <AtomText text={messages.loading} font="body" color="muted" />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <>
          <OrgItemList
            label={messages.list}
            emptyText={messages.empty}
            items={list.devices.map((device) => ({
              id: device.id,
              label: device.name,
              detail: messages.detail(
                format.date(device.createdAt, "long"),
                lastUse(device.lastUse, messages, format),
              ),
            }))}
            action={{ label: messages.remove, onPress: props.onRevoke }}
          />
          {adding(list.isLimitReached, props, messages)}
        </>
      );
  }
}

function lastUse(
  use: DeviceEntry["lastUse"],
  messages: Messages,
  format: Format,
): string {
  switch (use.kind) {
    case "never":
      return messages.neverUsed;
    case "used":
      return messages.lastUsed(format.dateTime(use.at, "long"));
  }
}

function adding(
  isLimitReached: boolean,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (isLimitReached) {
    case true:
      return <MolNotice tone="info" text={messages.limitReached} />;
    case false:
      return (
        <AtomButton
          label={messages.add}
          appearance="secondary"
          onPress={props.onAdd}
        />
      );
  }
}

function overlay(props: Props, messages: Messages): ReactNode {
  const dialog = props.state.dialog;
  switch (dialog.kind) {
    case "closed":
      return null;
    case "naming":
      return (
        <OrgEditDialog
          isOpen={true}
          title={messages.addTitle}
          description={addDescription(props.mountsFiles, messages)}
          notice={creationNotice(dialog.problem, messages)}
          fields={
            <MolTextField
              label={messages.name}
              value={dialog.name}
              onChange={props.onNameChange}
              hint={messages.nameHint}
              error={nameError(dialog.problem, messages)}
              isRequired={true}
              autoComplete="off"
            />
          }
          submitLabel={messages.create}
          cancelLabel={messages.cancel}
          submitState={props.state.busy}
          onSubmit={props.onCreate}
          onClose={props.onClose}
        />
      );
    case "created":
      return createdDialog(dialog, props, messages);
    case "revoking":
      return (
        <OrgConfirmDialog
          isOpen={true}
          title={messages.removeTitle(dialog.name)}
          description={removeDescription(dialog.notice, props, messages)}
          confirmLabel={messages.remove}
          cancelLabel={messages.cancel}
          confirmState={props.state.busy}
          onConfirm={props.onRevokeConfirm}
          onClose={props.onClose}
        />
      );
  }
}

function createdDialog(
  dialog: Extract<DevicesDialog, { kind: "created" }>,
  props: Props,
  messages: Messages,
): ReactNode {
  return (
    <AtomModal
      isOpen={true}
      title={messages.createdTitle(dialog.name)}
      description={messages.createdDescription}
      onClose={props.onClose}
      footer={
        <AtomButton
          label={messages.done}
          appearance="primary"
          onPress={props.onClose}
        />
      }
    >
      <OrgDescriptionList
        rows={[
          {
            label: messages.server,
            value: copyable(dialog.host, messages.copyServer, messages),
          },
          {
            label: messages.username,
            value: copyable(dialog.username, messages.copyUsername, messages),
          },
          {
            label: messages.password,
            value: copyable(dialog.password, messages.copyPassword, messages),
          },
        ]}
      />
      {syncTitle(props, messages)}
      {separateAccounts(props.syncsContacts, messages)}
      <OrgDescriptionList
        rows={[
          ...appleRows(props.syncsContacts, messages),
          {
            label: messages.androidTitle,
            value: (
              <>
                <AtomText text={messages.androidSteps} font="body" />
                <AtomQrCode text={dialog.davx5Link} label={messages.qrCode} />
                <AtomLink
                  label={messages.openDavx5}
                  href={dialog.davx5Link}
                  appearance="button"
                />
              </>
            ),
          },
        ]}
      />
      {filesSetup(dialog.filesAddress, props.mountsFiles, messages)}
    </AtomModal>
  );
}

/** Tells the sync from the drive, and so only shows next to it. */
function syncTitle(props: Props, messages: Messages): ReactNode {
  switch (props.mountsFiles) {
    case true:
      return (
        <AtomText
          text={whatSyncs(props.syncsContacts, messages)}
          font="title"
          element="h3"
        />
      );
    case false:
      return null;
  }
}

function whatSyncs(syncsContacts: boolean, messages: Messages): string {
  switch (syncsContacts) {
    case true:
      return messages.syncContactsAndCalendar;
    case false:
      return messages.syncCalendar;
  }
}

/** Opening the Dateiablage as a drive, with the login shown above. */
function filesSetup(
  address: string,
  mountsFiles: boolean,
  messages: Messages,
): ReactNode {
  switch (mountsFiles) {
    case true:
      return (
        <>
          <AtomText text={messages.files} font="title" element="h3" />
          <MolNotice tone="info" text={messages.filesReadOnly} />
          <OrgDescriptionList
            rows={[
              {
                label: messages.filesAddress,
                value: copyable(address, messages.copyFilesAddress, messages),
              },
              steps(messages.filesMac, messages.filesMacSteps),
              steps(messages.filesWindows, messages.filesWindowsSteps),
              steps(messages.filesAndroid, messages.filesAndroidSteps),
            ]}
          />
        </>
      );
    case false:
      return null;
  }
}

/** Apple devices need an account each for the contacts and the calendar. */
function separateAccounts(
  syncsContacts: boolean,
  messages: Messages,
): ReactNode {
  switch (syncsContacts) {
    case true:
      return <MolNotice tone="info" text={messages.separateAccounts} />;
    case false:
      return null;
  }
}

function appleRows(
  syncsContacts: boolean,
  messages: Messages,
): readonly DescriptionListRow[] {
  switch (syncsContacts) {
    case true:
      return [
        steps(messages.iphoneContacts, messages.iphoneContactsSteps),
        steps(messages.iphoneCalendar, messages.iphoneCalendarSteps),
        steps(messages.macContacts, messages.macContactsSteps),
        steps(messages.macCalendar, messages.macCalendarSteps),
      ];
    case false:
      return [
        steps(messages.iphoneTitle, messages.iphoneCalendarSteps),
        steps(messages.macTitle, messages.macCalendarSteps),
      ];
  }
}

function steps(label: string, text: string): DescriptionListRow {
  return { label, value: <AtomText text={text} font="body" /> };
}

/** A value shown in full, as it may be typed on another device. */
function copyable(
  value: string,
  copyLabel: string,
  messages: Messages,
): ReactNode {
  return (
    <>
      <AtomText text={value} font="body" />
      <MolCopyButton
        text={value}
        copyLabel={copyLabel}
        copiedLabel={messages.copied}
        failedLabel={messages.copyFailed}
      />
    </>
  );
}

type NameProblem = Extract<DevicesDialog, { kind: "naming" }>["problem"];

function nameError(
  problem: NameProblem,
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "missing":
      return messages.nameMissing;
    case "invalid":
      return messages.nameInvalid;
    case "none":
    case "too-many-devices":
    case "failed":
      return undefined;
  }
}

function creationNotice(problem: NameProblem, messages: Messages): ReactNode {
  switch (problem) {
    case "too-many-devices":
      return <MolNotice tone="danger" text={messages.limitReached} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
    case "none":
    case "missing":
    case "invalid":
      return null;
  }
}

function addDescription(mountsFiles: boolean, messages: Messages): string {
  switch (mountsFiles) {
    case true:
      return messages.addDescriptionWithFiles;
    case false:
      return messages.addDescription;
  }
}

function removeDescription(
  notice: "none" | "failed",
  props: Props,
  messages: Messages,
): string {
  switch (notice) {
    case "none":
      return whatEnds(props, messages);
    case "failed":
      return messages.failed;
  }
}

function whatEnds(props: Props, messages: Messages): string {
  const disappears = whatDisappears(props.syncsContacts, messages);
  switch (props.mountsFiles) {
    case true:
      return `${disappears} ${messages.removeFiles}`;
    case false:
      return disappears;
  }
}

function whatDisappears(syncsContacts: boolean, messages: Messages): string {
  switch (syncsContacts) {
    case true:
      return messages.removeContactsAndCalendar;
    case false:
      return messages.removeCalendar;
  }
}

function toastState(
  toast: DevicesState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "removed":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.removed(toast.name),
      };
  }
}
