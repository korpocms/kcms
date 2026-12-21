import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * Where entering the setup code stands: waiting for input, sending, or
 * why the last attempt failed. claim-lost means an earlier claim of this
 * browser ended, so the code is needed again.
 */
export type SetupCodeStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "submitting" }
  | { readonly kind: "wrong-code" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | { readonly kind: "claim-lost" }
  | { readonly kind: "failed" };

/**
 * What the setup code step shows.
 */
export type SetupCodeState = {
  readonly code: string;
  readonly codeProblem: "none" | "missing";
  readonly status: SetupCodeStatus;
};

type CodeMessages = (typeof installationMessages)["de-DE"]["code"];

/**
 * The first setup step: the code from kcms-setup-code.php, which only
 * someone with FTP access to the web space can read (ADR 025).
 */
export function SetupCodeView(props: {
  state: SetupCodeState;
  onCodeChange: (code: string) => void;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(installationMessages).code;
  return (
    <TemplateCenteredContent
      content={
        <OrgForm
          title={messages.title}
          description={messages.description}
          titleElement="h1"
          notice={notice(props.state.status, messages)}
          fields={
            <MolTextField
              label={messages.code}
              hint={messages.hint}
              autoComplete="off"
              isRequired={true}
              value={props.state.code}
              onChange={props.onCodeChange}
              error={codeError(props.state.codeProblem, messages)}
            />
          }
          submitLabel={messages.submit}
          submitState={submitState(props.state.status)}
          onSubmit={props.onSubmit}
        />
      }
    />
  );
}

function notice(status: SetupCodeStatus, messages: CodeMessages): ReactNode {
  switch (status.kind) {
    case "idle":
    case "submitting":
      return null;
    case "wrong-code":
      return <MolNotice tone="danger" text={messages.wrongCode} />;
    case "throttled":
      return (
        <MolNotice
          tone="danger"
          text={messages.throttled(status.retryAfterSeconds)}
        />
      );
    case "claim-lost":
      return <MolNotice tone="info" text={messages.claimLost} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function codeError(
  problem: SetupCodeState["codeProblem"],
  messages: CodeMessages,
): string | undefined {
  switch (problem) {
    case "none":
      return undefined;
    case "missing":
      return messages.missing;
  }
}

function submitState(status: SetupCodeStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "submitting":
      return "pending";
    case "idle":
    case "wrong-code":
    case "throttled":
    case "claim-lost":
    case "failed":
      return "enabled";
  }
}
