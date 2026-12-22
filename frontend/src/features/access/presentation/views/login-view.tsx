import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { accessMessages } from "../messages/access-messages";

/**
 * Why a field of the login form is not accepted before sending.
 */
export type LoginFieldProblem = "none" | "missing";

/**
 * Where the login stands: waiting for input, sending, or why the last
 * attempt failed.
 */
export type LoginStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | { readonly kind: "invalid-credentials" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | { readonly kind: "failed" };

/**
 * What the login screen shows.
 */
export type LoginState = {
  readonly email: string;
  readonly password: string;
  readonly emailProblem: LoginFieldProblem;
  readonly passwordProblem: LoginFieldProblem;
  readonly status: LoginStatus;
};

type LoginMessages = (typeof accessMessages)["de-DE"]["login"];

/**
 * The login form: e-mail address and password, centred on the page,
 * with a link to the form for a forgotten password next to the button and
 * one to the registration for visitors without an account.
 */
export function LoginView(props: {
  state: LoginState;
  registerHref: string;
  forgotHref: string;
  onEmailChange: (email: string) => void;
  onPasswordChange: (password: string) => void;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(accessMessages).login;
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
                value={props.state.email}
                onChange={props.onEmailChange}
                error={fieldError(
                  props.state.emailProblem,
                  messages.emailMissing,
                )}
              />
              <MolTextField
                label={messages.password}
                type="password"
                autoComplete="current-password"
                isRequired={true}
                value={props.state.password}
                onChange={props.onPasswordChange}
                error={fieldError(
                  props.state.passwordProblem,
                  messages.passwordMissing,
                )}
              />
            </>
          }
          submitLabel={messages.submit}
          submitState={submitState(props.state.status)}
          onSubmit={props.onSubmit}
          secondaryActions={
            <AtomLink label={messages.forgot} href={props.forgotHref} />
          }
          footer={
            <AtomLink label={messages.register} href={props.registerHref} />
          }
        />
      }
    />
  );
}

function notice(status: LoginStatus, messages: LoginMessages): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
      return null;
    case "invalid-credentials":
      return <MolNotice tone="danger" text={messages.invalidCredentials} />;
    case "throttled":
      return (
        <MolNotice
          tone="danger"
          text={messages.throttled(status.retryAfterSeconds)}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function fieldError(
  problem: LoginFieldProblem,
  message: string,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return message;
  }
}

function submitState(status: LoginStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "invalid-credentials":
    case "throttled":
    case "failed":
      return "enabled";
  }
}
