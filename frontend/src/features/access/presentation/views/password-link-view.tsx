import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCheckboxField } from "../../../../design-system/molecules/checkbox-field/mol-checkbox-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import { accessMessages } from "../messages/access-messages";

/**
 * How far the new password meets the length rule of 12 to 128
 * characters, checked while typing.
 */
export type PasswordRule =
  | { readonly kind: "missing"; readonly characters: number }
  | { readonly kind: "met" }
  | { readonly kind: "too-long" };

/**
 * Where setting the password stands: waiting for input, sending, or why
 * the last attempt failed.
 */
export type PasswordLinkStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | { readonly kind: "too-short" }
  | { readonly kind: "too-long" }
  | { readonly kind: "rejected" }
  | { readonly kind: "failed" };

/**
 * What the page of a password link shows: the check of the link, its
 * account and form while it is valid, or why it cannot be used.
 */
export type PasswordLinkState =
  | { readonly kind: "checking" }
  | { readonly kind: "invalid" }
  | { readonly kind: "load-failed" }
  | {
      readonly kind: "valid";
      readonly linkKind: "activation" | "reset";
      readonly displayName: string;
      readonly email: string;
      readonly password: string;
      readonly reveal: "hidden" | "shown";
      readonly rule: PasswordRule;
      readonly status: PasswordLinkStatus;
    };

type Messages = (typeof accessMessages)["de-DE"]["passwordLink"];

type Props = {
  state: PasswordLinkState;
  /** The form that sends a new link, for links that are no longer valid. */
  forgotHref: string;
  onPasswordChange: (password: string) => void;
  onRevealChange: (reveal: boolean) => void;
  onSubmit: () => void;
};

/**
 * The page a password link leads to: one password field, which can be
 * shown in plain text, with the length rule checked while typing. A link
 * that is no longer valid leads to the form for a new one.
 */
export function PasswordLinkView(props: Props): ReactElement {
  const messages = useMessages(accessMessages).passwordLink;
  return <TemplateCenteredContent content={content(props, messages)} />;
}

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state;
  switch (state.kind) {
    case "checking":
      return <AtomSkeleton shape="block" />;
    case "load-failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "invalid":
      return (
        <OrgEmptyState
          glyph={glyphs.info}
          title={messages.invalidTitle}
          message={messages.invalidMessage}
          link={{ label: messages.forgot, href: props.forgotHref }}
        />
      );
    case "valid":
      return (
        <OrgForm
          title={messages.title[state.linkKind]}
          description={messages.account(state.displayName, state.email)}
          titleElement="h1"
          notice={notice(state.status, messages)}
          fields={
            <>
              <MolTextField
                label={messages.password}
                type={fieldType(state.reveal)}
                autoComplete="new-password"
                isRequired={true}
                value={state.password}
                onChange={props.onPasswordChange}
                hint={ruleText(state.rule, messages)}
                error={fieldError(state.status, messages)}
              />
              <MolCheckboxField
                label={messages.reveal}
                isSelected={isShown(state.reveal)}
                onChange={props.onRevealChange}
              />
            </>
          }
          submitLabel={messages.submit}
          submitState={submitState(state.status)}
          onSubmit={props.onSubmit}
        />
      );
  }
}

function fieldType(reveal: "hidden" | "shown"): "password" | "text" {
  switch (reveal) {
    case "hidden":
      return "password";
    case "shown":
      return "text";
  }
}

function isShown(reveal: "hidden" | "shown"): boolean {
  switch (reveal) {
    case "hidden":
      return false;
    case "shown":
      return true;
  }
}

function ruleText(rule: PasswordRule, messages: Messages): string {
  switch (rule.kind) {
    case "missing":
      return messages.ruleMissing(rule.characters);
    case "met":
      return messages.ruleMet;
    case "too-long":
      return messages.ruleTooLong;
  }
}

function fieldError(
  status: PasswordLinkStatus,
  messages: Messages,
): string | undefined {
  switch (status.kind) {
    case "too-short":
      return messages.tooShort;
    case "too-long":
      return messages.tooLong;
    case "idle":
    case "submitting":
    case "rejected":
    case "failed":
      return undefined;
  }
}

function notice(status: PasswordLinkStatus, messages: Messages): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
    case "too-short":
    case "too-long":
      return null;
    case "rejected":
      return <MolNotice tone="danger" text={messages.rejected} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function submitState(status: PasswordLinkStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "too-short":
    case "too-long":
    case "rejected":
    case "failed":
      return "enabled";
  }
}
