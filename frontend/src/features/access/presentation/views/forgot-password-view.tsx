import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * Where asking for a reset link stands: waiting for input, sending, or
 * why the last request was refused.
 */
export type ForgotPasswordStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | { readonly kind: "unavailable" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | { readonly kind: "failed" };

/**
 * What the form "Passwort vergessen" shows: the form, or the answer after
 * a request, which is the same whether or not an account exists.
 */
export type ForgotPasswordState =
  | {
      readonly kind: "form";
      readonly email: string;
      readonly emailProblem: "none" | "missing";
      readonly status: ForgotPasswordStatus;
    }
  | { readonly kind: "requested" };

type Messages = (typeof accessMessages)["de-DE"]["forgotPassword"];

type Props = {
  state: ForgotPasswordState;
  /** The login, to go back to. */
  loginHref: string;
  onEmailChange: (email: string) => void;
  onSubmit: () => void;
};

/**
 * The form that asks for a reset link: only the e-mail address. Its
 * answer never tells whether an account with the address exists
 * (ADR 030).
 */
export function ForgotPasswordView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).forgotPassword;
  return <TemplateCenteredContent content={content(props, messages)} />;
}

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.kind) {
    case "requested":
      return (
        <OrgEmptyState
          glyph={glyphs.mail}
          title={messages.requestedTitle}
          message={messages.requestedMessage}
          link={{ label: messages.login, href: props.loginHref }}
        />
      );
    case "form":
      return (
        <OrgForm
          title={messages.title}
          description={messages.description}
          titleElement="h1"
          notice={notice(state.status, messages)}
          fields={
            <MolTextField
              label={messages.email}
              type="email"
              autoComplete="username"
              isRequired={true}
              value={state.email}
              onChange={props.onEmailChange}
              error={emailError(state.emailProblem, messages)}
            />
          }
          submitLabel={messages.submit}
          submitState={submitState(state.status)}
          onSubmit={props.onSubmit}
          footer={<AtomLink label={messages.login} href={props.loginHref} />}
        />
      );
  }
}

function emailError(
  problem: "none" | "missing",
  messages: Messages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.emailMissing;
  }
}

function notice(status: ForgotPasswordStatus, messages: Messages): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
      return null;
    case "unavailable":
      return <MolNotice tone="danger" text={messages.unavailable} />;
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

function submitState(status: ForgotPasswordStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "unavailable":
    case "throttled":
    case "failed":
      return "enabled";
  }
}
