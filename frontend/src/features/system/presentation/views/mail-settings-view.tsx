import { Fragment, type ReactElement, type ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgFormRow } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { systemMessages } from "../messages/system-messages";

/**
 * How the connection to the mail server is encrypted.
 */
export type MailEncryptionChoice = "none" | "starttls" | "tls";

/**
 * Whether a field holds a value the user must correct.
 */
export type FieldError = "none" | "invalid";

/**
 * A header in the row editor and why it would be refused, if it would.
 */
export type HeaderRow = {
  /** Stays with the row while rows above it are removed. */
  readonly key: string;
  readonly name: string;
  readonly value: string;
  readonly issue: "none" | "name" | "reserved" | "duplicate" | "value";
};

/**
 * The stored password, which is never shown: none stored, one stored,
 * which an empty field keeps, or one that saving removes.
 */
export type PasswordState =
  | { readonly kind: "none-stored"; readonly value: string }
  | { readonly kind: "stored"; readonly value: string }
  | { readonly kind: "removing" };

/**
 * The form of the mail settings.
 */
export type MailForm = {
  readonly server: "configured" | "unconfigured";
  readonly host: string;
  readonly port: string;
  readonly encryption: MailEncryptionChoice;
  readonly username: string;
  readonly password: PasswordState;
  readonly senderAddress: string;
  readonly batchSize: string;
  readonly headers: readonly HeaderRow[];
  readonly errors: {
    readonly host: FieldError;
    readonly port: FieldError;
    readonly username: FieldError;
    readonly password: FieldError;
    readonly senderAddress: FieldError;
    readonly batchSize: FieldError;
    readonly headers: "none" | "too-many";
  };
  readonly addHeader: ButtonState;
  readonly notice: "none" | "rejected" | "save-failed";
  readonly saveState: ButtonState;
  /** Whether the test mail can be sent now, or what has to happen first. */
  readonly test:
    | { readonly kind: "ready"; readonly button: ButtonState }
    | { readonly kind: "needs-server" }
    | { readonly kind: "needs-save" };
  readonly testResult:
    | { readonly kind: "none" }
    | { readonly kind: "sent"; readonly recipient: string }
    | { readonly kind: "unavailable" }
    | { readonly kind: "failed"; readonly reason: string }
    | { readonly kind: "error" };
};

/**
 * What the section of the mail settings shows, and the toast of the last
 * save.
 */
export type MailSettingsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: MailForm };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

/**
 * A field of the form that is edited as text.
 */
export type MailTextField =
  | "host"
  | "port"
  | "username"
  | "senderAddress"
  | "batchSize";

type Messages = (typeof systemMessages)["de-DE"]["mail"];

const ENCRYPTIONS: readonly MailEncryptionChoice[] = [
  "none",
  "starttls",
  "tls",
];

type Props = {
  state: MailSettingsState;
  onChange: (field: MailTextField, value: string) => void;
  onEncryptionChange: (encryption: MailEncryptionChoice) => void;
  onPasswordChange: (password: string) => void;
  onRemovePassword: () => void;
  onKeepPassword: () => void;
  onHeaderChange: (
    index: number,
    part: "name" | "value",
    value: string,
  ) => void;
  onAddHeader: () => void;
  onRemoveHeader: (index: number) => void;
  onSave: () => void;
  onSendTest: () => void;
};

/**
 * The title and description of the mail settings section, for the page
 * that places it.
 */
export function useMailSettingsIntro(): {
  title: string;
  description: string;
} {
  const messages = useMessages(systemMessages).mail;
  return { title: messages.title, description: messages.description };
}

/**
 * The fields of the mail settings as a section of the host's settings
 * page: the SMTP server, the write-only password, the sender address,
 * the row editor of the global headers, saving, and the test mail with
 * its result.
 */
export function MailSettingsView(props: Props): ReactElement {
  const messages = useMessages(systemMessages).mail;
  return (
    <TemplateEmbedded
      content={content(props, messages)}
      overlay={null}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return form(state.form, props, messages);
  }
}

function form(form: MailForm, props: Props, messages: Messages): ReactNode {
  return (
    <>
      {serverNotice(form.server, messages)}
      <OrgFormRow>
        <MolTextField
          label={messages.host}
          value={form.host}
          hint={messages.hostHint}
          autoComplete="off"
          isRequired={true}
          error={fieldError(form.errors.host, messages.hostInvalid)}
          onChange={(value) => props.onChange("host", value)}
        />
        <MolTextField
          label={messages.port}
          value={form.port}
          hint={messages.portHint}
          autoComplete="off"
          isRequired={true}
          error={fieldError(form.errors.port, messages.portInvalid)}
          onChange={(value) => props.onChange("port", value)}
        />
      </OrgFormRow>
      <AtomSelect
        label={messages.encryption}
        value={form.encryption}
        options={ENCRYPTIONS.map((value) => ({
          value,
          label: encryptionLabel(value, messages),
        }))}
        onChange={(value) => props.onEncryptionChange(encryption(value))}
      />
      <MolTextField
        label={messages.username}
        value={form.username}
        hint={messages.usernameHint}
        autoComplete="off"
        error={fieldError(form.errors.username, messages.usernameInvalid)}
        onChange={(value) => props.onChange("username", value)}
      />
      {password(form, props, messages)}
      <MolTextField
        label={messages.senderAddress}
        value={form.senderAddress}
        hint={messages.senderAddressHint}
        type="email"
        autoComplete="off"
        isRequired={true}
        error={fieldError(
          form.errors.senderAddress,
          messages.senderAddressInvalid,
        )}
        onChange={(value) => props.onChange("senderAddress", value)}
      />
      <MolTextField
        label={messages.batchSize}
        value={form.batchSize}
        hint={messages.batchSizeHint}
        autoComplete="off"
        isRequired={true}
        error={fieldError(form.errors.batchSize, messages.batchSizeInvalid)}
        onChange={(value) => props.onChange("batchSize", value)}
      />
      <AtomText text={messages.headers} font="label" element="h3" />
      <AtomText
        text={messages.headersDescription}
        font="body-small"
        color="muted"
        element="p"
      />
      {headers(form, props, messages)}
      {headersNotice(form.errors.headers, messages)}
      <AtomButton
        label={messages.addHeader}
        appearance="secondary"
        state={form.addHeader}
        onPress={props.onAddHeader}
      />
      {saveNotice(form.notice, messages)}
      <AtomButton
        label={messages.save}
        appearance="primary"
        state={form.saveState}
        onPress={props.onSave}
      />
      {testResult(form.testResult, messages)}
      {test(form.test, props, messages)}
    </>
  );
}

function serverNotice(
  server: MailForm["server"],
  messages: Messages,
): ReactNode {
  switch (server) {
    case "configured":
      return null;
    case "unconfigured":
      return <MolNotice tone="info" text={messages.unconfigured} />;
  }
}

function password(form: MailForm, props: Props, messages: Messages): ReactNode {
  const error = fieldError(form.errors.password, messages.passwordInvalid);
  switch (form.password.kind) {
    case "none-stored":
      return (
        <MolTextField
          label={messages.password}
          value={form.password.value}
          hint={messages.passwordNone}
          type="password"
          autoComplete="new-password"
          error={error}
          onChange={props.onPasswordChange}
        />
      );
    case "stored":
      return (
        <>
          <MolTextField
            label={messages.password}
            value={form.password.value}
            hint={messages.passwordStored}
            type="password"
            autoComplete="new-password"
            error={error}
            onChange={props.onPasswordChange}
          />
          <AtomButton
            label={messages.removePassword}
            appearance="quiet"
            onPress={props.onRemovePassword}
          />
        </>
      );
    case "removing":
      return (
        <>
          <MolNotice tone="info" text={messages.passwordRemoving} />
          <AtomButton
            label={messages.keepPassword}
            appearance="quiet"
            onPress={props.onKeepPassword}
          />
        </>
      );
  }
}

function headers(form: MailForm, props: Props, messages: Messages): ReactNode {
  return form.headers.map((header, index) => {
    const number = index + 1;
    return (
      <Fragment key={header.key}>
        <OrgFormRow>
          <MolTextField
            label={messages.headerName(number)}
            value={header.name}
            autoComplete="off"
            error={nameError(header.issue, messages)}
            onChange={(value) => props.onHeaderChange(index, "name", value)}
          />
          <MolTextField
            label={messages.headerValue(number)}
            value={header.value}
            autoComplete="off"
            error={valueError(header.issue, messages)}
            onChange={(value) => props.onHeaderChange(index, "value", value)}
          />
        </OrgFormRow>
        <AtomButton
          label={messages.removeHeader(number)}
          appearance="quiet"
          onPress={() => props.onRemoveHeader(index)}
        />
      </Fragment>
    );
  });
}

function nameError(
  issue: HeaderRow["issue"],
  messages: Messages,
): string | undefined {
  switch (issue) {
    case "none":
    case "value":
      return undefined;
    case "name":
      return messages.headerNameInvalid;
    case "reserved":
      return messages.headerNameReserved;
    case "duplicate":
      return messages.headerNameDuplicate;
  }
}

function valueError(
  issue: HeaderRow["issue"],
  messages: Messages,
): string | undefined {
  switch (issue) {
    case "none":
    case "name":
    case "reserved":
    case "duplicate":
      return undefined;
    case "value":
      return messages.headerValueInvalid;
  }
}

function headersNotice(
  problem: MailForm["errors"]["headers"],
  messages: Messages,
): ReactNode {
  switch (problem) {
    case "none":
      return null;
    case "too-many":
      return <MolNotice tone="danger" text={messages.headersTooMany} />;
  }
}

function saveNotice(notice: MailForm["notice"], messages: Messages): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "rejected":
      return <MolNotice tone="danger" text={messages.rejected} />;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function test(
  state: MailForm["test"],
  props: Props,
  messages: Messages,
): ReactNode {
  switch (state.kind) {
    case "ready":
      return (
        <AtomButton
          label={messages.sendTest}
          appearance="secondary"
          state={state.button}
          onPress={props.onSendTest}
        />
      );
    case "needs-server":
      return disabledTest(messages.testNeedsServer, messages);
    case "needs-save":
      return disabledTest(messages.testNeedsSave, messages);
  }
}

function disabledTest(reason: string, messages: Messages): ReactNode {
  return (
    <>
      <AtomText text={reason} font="body-small" color="muted" element="p" />
      <AtomButton
        label={messages.sendTest}
        appearance="secondary"
        state="disabled"
      />
    </>
  );
}

function testResult(
  result: MailForm["testResult"],
  messages: Messages,
): ReactNode {
  switch (result.kind) {
    case "none":
      return null;
    case "sent":
      return (
        <MolNotice tone="info" text={messages.testSent(result.recipient)} />
      );
    case "unavailable":
      return <MolNotice tone="danger" text={messages.testUnavailable} />;
    case "failed":
      return (
        <MolNotice tone="danger" text={messages.testFailed(result.reason)} />
      );
    case "error":
      return <MolNotice tone="danger" text={messages.testError} />;
  }
}

function fieldError(error: FieldError, message: string): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return message;
  }
}

function encryptionLabel(
  value: MailEncryptionChoice,
  messages: Messages,
): string {
  switch (value) {
    case "none":
      return messages.encryptionNone;
    case "starttls":
      return messages.encryptionStartTls;
    case "tls":
      return messages.encryptionTls;
  }
}

function encryption(value: string): MailEncryptionChoice {
  switch (value) {
    case "none":
    case "starttls":
    case "tls":
      return value;
  }
  return "starttls";
}

function toastState(
  toast: MailSettingsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
  }
}
