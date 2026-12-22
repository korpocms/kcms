import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomHoneypot } from "../../../../design-system/atoms/honeypot/atom-honeypot.tsx";
import { AtomLink } from "../../../../design-system/atoms/link/atom-link.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  OrgForm,
  OrgFormRow,
} from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import { registrationMessages } from "../messages/registration-messages";

/**
 * The fields of the registration form that people fill in.
 */
export type RegistrationField = "email" | "firstName" | "lastName" | "birthday";

/**
 * Where the registration stands: waiting for input, sending, sent, or why
 * the last attempt failed.
 */
export type RegistrationStatus =
  | "idle"
  | "submitting"
  | "sent"
  | "invalid"
  | "failed";

/**
 * Why a field was refused at the last attempt.
 */
export type RegistrationFieldError = "missing" | "invalidEmail";

/**
 * What the registration screen shows. errors holds the fields refused at
 * the last attempt.
 */
export type RegistrationState = {
  readonly values: Readonly<Record<RegistrationField, string>>;
  readonly honeypot: string;
  readonly errors: Readonly<
    Partial<Record<RegistrationField, RegistrationFieldError>>
  >;
  readonly status: RegistrationStatus;
};

type Messages = (typeof registrationMessages)["de-DE"]["form"];

/**
 * The registration form on the way to the login: e-mail address, names,
 * and birthday, then a confirmation once the request is sent.
 */
export function RegistrationView(props: {
  state: RegistrationState;
  loginHref: string;
  onChange: (field: RegistrationField, value: string) => void;
  onHoneypotChange: (value: string) => void;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(registrationMessages).form;
  return <TemplateCenteredContent content={content(props, messages)} />;
}

function content(
  props: Parameters<typeof RegistrationView>[0],
  messages: Messages,
): ReactNode {
  switch (props.state.status) {
    case "sent":
      return (
        <OrgEmptyState
          glyph={glyphs.check}
          title={messages.sentTitle}
          message={messages.sentMessage}
          link={{ label: messages.toLogin, href: props.loginHref }}
        />
      );
    case "idle":
    case "submitting":
    case "invalid":
    case "failed":
      return form(props, messages);
  }
}

function form(
  props: Parameters<typeof RegistrationView>[0],
  messages: Messages,
): ReactNode {
  const field = (
    name: RegistrationField,
    label: string,
    type: "text" | "email" | "date",
    autoComplete: "email" | "given-name" | "family-name" | "bday",
    hint?: string,
  ): ReactNode => (
    <MolTextField
      label={label}
      hint={hint}
      type={type}
      autoComplete={autoComplete}
      isRequired={true}
      value={props.state.values[name]}
      onChange={(value) => props.onChange(name, value)}
      error={fieldError(props.state.errors[name], messages)}
    />
  );
  return (
    <OrgForm
      title={messages.title}
      description={messages.description}
      titleElement="h1"
      notice={notice(props.state.status, messages)}
      fields={
        <>
          {field("email", messages.email, "email", "email", messages.emailHint)}
          <OrgFormRow>
            {field("firstName", messages.firstName, "text", "given-name")}
            {field("lastName", messages.lastName, "text", "family-name")}
          </OrgFormRow>
          {field("birthday", messages.birthday, "date", "bday")}
          <AtomHoneypot
            label={messages.honeypot}
            value={props.state.honeypot}
            onChange={props.onHoneypotChange}
          />
        </>
      }
      submitLabel={messages.submit}
      submitState={submitState(props.state.status)}
      onSubmit={props.onSubmit}
      footer={<AtomLink label={messages.toLogin} href={props.loginHref} />}
    />
  );
}

function fieldError(
  error: RegistrationFieldError | undefined,
  messages: Messages,
): string | undefined {
  switch (error) {
    case "missing":
      return messages.missing;
    case "invalidEmail":
      return messages.invalidEmail;
    case undefined:
      return undefined;
  }
}

function notice(status: RegistrationStatus, messages: Messages): ReactNode {
  switch (status) {
    case "idle":
    case "submitting":
    case "sent":
      return null;
    case "invalid":
      return <MolNotice tone="danger" text={messages.invalid} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function submitState(status: RegistrationStatus): "enabled" | "pending" {
  switch (status) {
    case "submitting":
      return "pending";
    case "idle":
    case "sent":
    case "invalid":
    case "failed":
      return "enabled";
  }
}
