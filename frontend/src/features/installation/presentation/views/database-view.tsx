import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * A field of the database form.
 */
export type DatabaseField = "host" | "port" | "name" | "user" | "password";

/**
 * Where connecting the database stands: waiting for input, testing the
 * connection, or why the last attempt failed.
 */
export type DatabaseStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | { readonly kind: "connection-failed" }
  | { readonly kind: "privilege-missing" }
  | { readonly kind: "failed" };

/**
 * What the database step shows. The port is the text as typed.
 */
export type DatabaseState = {
  readonly values: Readonly<Record<DatabaseField, string>>;
  readonly problems: {
    readonly host: "none" | "missing";
    readonly port: "none" | "invalid";
    readonly name: "none" | "missing";
    readonly user: "none" | "missing";
  };
  readonly status: DatabaseStatus;
};

type DatabaseMessages = (typeof installationMessages)["de-DE"]["database"];

/**
 * The second setup step: the connection to the MariaDB or MySQL database.
 * The password is never suggested, so it is always typed.
 */
export function DatabaseView(props: {
  state: DatabaseState;
  onFieldChange: (field: DatabaseField, value: string) => void;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(installationMessages).database;
  const { values, problems } = props.state;
  return (
    <TemplateCenteredContent
      content={
        <OrgForm
          title={messages.title}
          description={messages.description}
          titleElement="h1"
          notice={notice(props.state.status, messages)}
          fields={
            <>
              <MolTextField
                label={messages.host}
                autoComplete="off"
                isRequired={true}
                value={values.host}
                onChange={(value) => props.onFieldChange("host", value)}
                error={missingError(problems.host, messages.hostMissing)}
              />
              <MolTextField
                label={messages.port}
                hint={messages.portHint}
                autoComplete="off"
                isRequired={true}
                value={values.port}
                onChange={(value) => props.onFieldChange("port", value)}
                error={portError(problems.port, messages)}
              />
              <MolTextField
                label={messages.name}
                autoComplete="off"
                isRequired={true}
                value={values.name}
                onChange={(value) => props.onFieldChange("name", value)}
                error={missingError(problems.name, messages.nameMissing)}
              />
              <MolTextField
                label={messages.user}
                autoComplete="off"
                isRequired={true}
                value={values.user}
                onChange={(value) => props.onFieldChange("user", value)}
                error={missingError(problems.user, messages.userMissing)}
              />
              <MolTextField
                label={messages.password}
                type="password"
                autoComplete="off"
                value={values.password}
                onChange={(value) => props.onFieldChange("password", value)}
              />
            </>
          }
          submitLabel={messages.submit}
          submitState={submitState(props.state.status)}
          onSubmit={props.onSubmit}
        />
      }
    />
  );
}

function notice(status: DatabaseStatus, messages: DatabaseMessages): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
      return null;
    case "connection-failed":
      return <MolNotice tone="danger" text={messages.connectionFailed} />;
    case "privilege-missing":
      return <MolNotice tone="danger" text={messages.privilegeMissing} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function missingError(
  problem: "none" | "missing",
  message: string,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return message;
  }
}

function portError(
  problem: DatabaseState["problems"]["port"],
  messages: DatabaseMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "invalid":
      return messages.portInvalid;
  }
}

function submitState(status: DatabaseStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "connection-failed":
    case "privilege-missing":
    case "failed":
      return "enabled";
  }
}
