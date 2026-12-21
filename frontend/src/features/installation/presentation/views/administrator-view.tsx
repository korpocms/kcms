import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * A field of the administrator form.
 */
export type AdministratorField =
  | "email"
  | "displayName"
  | "password"
  | "passwordConfirmation";

/**
 * Where creating the administrator stands: waiting for input, sending,
 * or why the last attempt failed. migrated is the idle state right after
 * the tables were created, which the step confirms.
 */
export type AdministratorStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "migrated" }
  | { readonly kind: "submitting" }
  | { readonly kind: "rejected" }
  | { readonly kind: "failed" };

/**
 * What the administrator step shows.
 */
export type AdministratorState = {
  readonly values: Readonly<Record<AdministratorField, string>>;
  readonly problems: {
    readonly email: "none" | "missing" | "invalid";
    readonly displayName: "none" | "missing" | "too-long";
    readonly password: "none" | "too-short" | "too-long";
    readonly passwordConfirmation: "none" | "mismatch";
  };
  readonly status: AdministratorStatus;
};

type AdministratorMessages =
  (typeof installationMessages)["de-DE"]["administrator"];

/**
 * The last setup step: the first account, which gets the Administrator
 * role. The password rule is shown before anyone breaks it.
 */
export function AdministratorView(props: {
  state: AdministratorState;
  onFieldChange: (field: AdministratorField, value: string) => void;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(installationMessages).administrator;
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
                label={messages.email}
                type="email"
                autoComplete="username"
                isRequired={true}
                value={values.email}
                onChange={(value) => props.onFieldChange("email", value)}
                error={emailError(problems.email, messages)}
              />
              <MolTextField
                label={messages.displayName}
                hint={messages.displayNameHint}
                autoComplete="name"
                isRequired={true}
                value={values.displayName}
                onChange={(value) => props.onFieldChange("displayName", value)}
                error={displayNameError(problems.displayName, messages)}
              />
              <MolTextField
                label={messages.password}
                hint={messages.passwordHint}
                type="password"
                autoComplete="new-password"
                isRequired={true}
                value={values.password}
                onChange={(value) => props.onFieldChange("password", value)}
                error={passwordError(problems.password, messages)}
              />
              <MolTextField
                label={messages.passwordConfirmation}
                type="password"
                autoComplete="new-password"
                isRequired={true}
                value={values.passwordConfirmation}
                onChange={(value) =>
                  props.onFieldChange("passwordConfirmation", value)
                }
                error={confirmationError(
                  problems.passwordConfirmation,
                  messages,
                )}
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

function notice(
  status: AdministratorStatus,
  messages: AdministratorMessages,
): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
      return null;
    case "migrated":
      return <MolNotice tone="info" text={messages.migrated} />;
    case "rejected":
      return <MolNotice tone="danger" text={messages.rejected} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function emailError(
  problem: AdministratorState["problems"]["email"],
  messages: AdministratorMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.emailMissing;
    case "invalid":
      return messages.emailInvalid;
  }
}

function displayNameError(
  problem: AdministratorState["problems"]["displayName"],
  messages: AdministratorMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.displayNameMissing;
    case "too-long":
      return messages.displayNameTooLong;
  }
}

function passwordError(
  problem: AdministratorState["problems"]["password"],
  messages: AdministratorMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "too-short":
      return messages.passwordTooShort;
    case "too-long":
      return messages.passwordTooLong;
  }
}

function confirmationError(
  problem: AdministratorState["problems"]["passwordConfirmation"],
  messages: AdministratorMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "mismatch":
      return messages.confirmationMismatch;
  }
}

function submitState(status: AdministratorStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "migrated":
    case "rejected":
    case "failed":
      return "enabled";
  }
}
