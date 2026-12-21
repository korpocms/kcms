import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgForm } from "../../../../design-system/organisms/form/org-form.tsx";
import { TemplateCenteredContent } from "../../../../design-system/templates/centered-content/template-centered-content.tsx";
import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { installationMessages } from "../messages/installation-messages";

/**
 * Where creating the tables stands: not started, running, or failed.
 */
export type MigrationStatus =
  | { readonly kind: "idle" }
  | { readonly kind: "running" }
  | { readonly kind: "failed" };

/**
 * What the migration step shows.
 */
export type MigrationState = {
  readonly status: MigrationStatus;
};

type MigrateMessages = (typeof installationMessages)["de-DE"]["migrate"];

/**
 * The third setup step: one button that runs the core migrations on the
 * connected database. Running them again changes nothing, so a failed run
 * can simply be repeated.
 */
export function MigrationView(props: {
  state: MigrationState;
  onSubmit: () => void;
}): ReactElement {
  const messages = useMessages(installationMessages).migrate;
  return (
    <TemplateCenteredContent
      content={
        <OrgForm
          title={messages.title}
          description={messages.description}
          titleElement="h1"
          notice={notice(props.state.status, messages)}
          fields={null}
          submitLabel={messages.submit}
          submitState={submitState(props.state.status)}
          onSubmit={props.onSubmit}
        />
      }
    />
  );
}

function notice(status: MigrationStatus, messages: MigrateMessages): ReactNode {
  switch (status.kind) {
    case "idle":
      return null;
    case "running":
      return <MolNotice tone="info" text={messages.running} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.failed} />;
  }
}

function submitState(status: MigrationStatus): "enabled" | "pending" {
  switch (status.kind) {
    case "running":
      return "pending";
    case "idle":
    case "failed":
      return "enabled";
  }
}
