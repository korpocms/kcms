import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomCodeBlock } from "../../../../design-system/atoms/code-block/atom-code-block.tsx";
import { AtomDisclosure } from "../../../../design-system/atoms/disclosure/atom-disclosure.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type DataSectionLink,
  type DataSectionRow,
  OrgDataSection,
} from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { TemplateProfile } from "../../../../design-system/templates/profile/template-profile.tsx";
import { packagesMessages } from "../messages/packages-messages";

const REPOSITORY_URL = "https://github.com/korpocms/kcms";
const LICENCE_URL = `${REPOSITORY_URL}/blob/main/LICENSE`;

/** Why an update failed, in the terms the page explains it in. */
export type FailureReason =
  | "download"
  | "check"
  | "prepare"
  | "migrate"
  | "activate";

/** The PHP version an update needs, or its constraint as given. */
export type PhpNeed =
  | { readonly kind: "minimum"; readonly version: string }
  | { readonly kind: "constraint"; readonly constraint: string };

/** An update to a newer version, with the page of its changes. */
type KnownUpdate = {
  readonly version: string;
  readonly changesUrl: string;
};

/**
 * What the page says first: whether KCMS is up to date, or where the
 * update to a newer version stands.
 */
export type UpdatesStatus =
  | { readonly kind: "upToDate" }
  | { readonly kind: "neverChecked" }
  | { readonly kind: "checkFailed" }
  | { readonly kind: "development" }
  | ({
      readonly kind: "available";
      readonly mode: "automatic" | "manual";
    } & KnownUpdate)
  | ({ readonly kind: "waiting" } & KnownUpdate)
  | ({ readonly kind: "preparing" } & KnownUpdate)
  | ({
      readonly kind: "failed";
      readonly reason: FailureReason;
      /** The technical text, in English. */
      readonly detail: string;
      readonly at: Date;
      readonly retry:
        | { readonly kind: "none" }
        | { readonly kind: "at"; readonly time: Date };
    } & KnownUpdate)
  | ({ readonly kind: "unsuitable"; readonly php: PhpNeed } & KnownUpdate);

/**
 * The loaded page: the status and the facts of the installation.
 */
export type UpdatesPage = {
  readonly status: UpdatesStatus;
  readonly installed:
    | { readonly kind: "development" }
    | { readonly kind: "release"; readonly version: string };
  readonly mode: "automatic" | "manual";
  readonly lastCheck:
    | { readonly kind: "never" }
    | { readonly kind: "succeeded"; readonly at: Date }
    | { readonly kind: "failed"; readonly at: Date };
  readonly lastCompleted:
    | { readonly kind: "none" }
    | {
        readonly kind: "completed";
        readonly version: string;
        readonly at: Date;
      };
};

export type UpdatesState =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly retry: "enabled" | "pending" }
  | { readonly kind: "loaded"; readonly page: UpdatesPage };

type Messages = (typeof packagesMessages)["de-DE"]["updates"];

type Props = {
  state: UpdatesState;
  onRetry: () => void;
  /** The address of the updates in the technical log. */
  logHref: string;
};

/**
 * The Updates page (PRD 003): the status of the updates, then the facts
 * of the installation with links to its source code, its licence, and
 * the technical log.
 */
export function UpdatesView(props: Props): ReactElement {
  const messages = useMessages(packagesMessages).updates;
  const format = useFormat();
  return (
    <TemplateProfile
      header={{ title: messages.title }}
      sections={sections(props, messages, format)}
    />
  );
}

function sections(props: Props, messages: Messages, format: Format): ReactNode {
  const state = props.state;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.loadFailed} />
          <AtomButton
            label={messages.retry}
            appearance="secondary"
            state={state.retry}
            onPress={props.onRetry}
          />
        </>
      );
    case "loaded":
      return pageSections(state.page, props.logHref, messages, format);
  }
}

// Without an update, its status heads the facts of the installation.
function pageSections(
  page: UpdatesPage,
  logHref: string,
  messages: Messages,
  format: Format,
): ReactNode {
  const facts = installationFacts(page, logHref, messages, format);
  const texts = messages.status;
  const status = page.status;
  switch (status.kind) {
    case "upToDate":
      return <OrgDataSection title={texts.upToDate} {...facts} />;
    case "neverChecked":
      return (
        <OrgDataSection
          title={texts.neverChecked}
          description={texts.neverCheckedText}
          {...facts}
        />
      );
    case "checkFailed":
      return (
        <OrgDataSection
          title={texts.checkFailed}
          description={texts.checkFailedText}
          {...facts}
        />
      );
    case "development":
      return <OrgDataSection title={texts.development} {...facts} />;
    case "available":
    case "waiting":
    case "preparing":
    case "failed":
    case "unsuitable":
      return (
        <>
          {updateSection(status, messages, format)}
          <OrgDataSection title={messages.installation} {...facts} />
        </>
      );
  }
}

function updateSection(
  status: Extract<UpdatesStatus, KnownUpdate>,
  messages: Messages,
  format: Format,
): ReactElement {
  const texts = messages.status;
  switch (status.kind) {
    case "available":
      return (
        <OrgDataSection
          title={texts.available(status.version)}
          description={texts.availableText[status.mode]}
          rows={[]}
          links={changes(status, messages)}
        />
      );
    case "waiting":
      return (
        <OrgDataSection
          title={texts.waiting(status.version)}
          rows={[]}
          links={changes(status, messages)}
        />
      );
    case "preparing":
      return (
        <OrgDataSection
          title={texts.preparing(status.version)}
          description={texts.preparingText}
          rows={[]}
          links={changes(status, messages)}
        />
      );
    case "failed":
      return (
        <OrgDataSection
          title={texts.failed(status.version)}
          description={messages.reasons[status.reason]}
          rows={[
            {
              label: messages.failedAt,
              value: format.dateTime(status.at, "short"),
            },
            {
              label: messages.nextAttempt,
              value: nextAttempt(status.retry, messages, format),
            },
          ]}
          links={changes(status, messages)}
          content={
            <AtomDisclosure label={messages.details} appearance="detail">
              <AtomCodeBlock code={status.detail} label={messages.details} />
            </AtomDisclosure>
          }
        />
      );
    case "unsuitable":
      return (
        <OrgDataSection
          title={texts.unsuitable(status.version)}
          description={phpNeed(status.php, messages)}
          rows={[]}
          links={changes(status, messages)}
        />
      );
  }
}

function changes(
  update: KnownUpdate,
  messages: Messages,
): readonly DataSectionLink[] {
  return [
    { label: messages.changes, href: update.changesUrl, opensInNewTab: true },
  ];
}

function nextAttempt(
  retry: Extract<UpdatesStatus, { kind: "failed" }>["retry"],
  messages: Messages,
  format: Format,
): string {
  switch (retry.kind) {
    case "none":
      return messages.noAttempt;
    case "at":
      return format.dateTime(retry.time, "short");
  }
}

function phpNeed(php: PhpNeed, messages: Messages): string {
  switch (php.kind) {
    case "minimum":
      return messages.status.needsMinimum(php.version);
    case "constraint":
      return messages.status.needsConstraint(php.constraint);
  }
}

function installationFacts(
  page: UpdatesPage,
  logHref: string,
  messages: Messages,
  format: Format,
): {
  readonly rows: readonly DataSectionRow[];
  readonly links: readonly DataSectionLink[];
} {
  return {
    rows: [
      {
        label: messages.installed,
        value: installed(page.installed, messages),
      },
      { label: messages.mode, value: messages.modes[page.mode] },
      {
        label: messages.lastCheck,
        value: lastCheck(page.lastCheck, messages, format),
      },
      {
        label: messages.lastCompleted,
        value: lastCompleted(page.lastCompleted, messages, format),
      },
    ],
    links: [
      { label: messages.log, href: logHref },
      { label: messages.repository, href: REPOSITORY_URL, opensInNewTab: true },
      { label: messages.licence, href: LICENCE_URL, opensInNewTab: true },
    ],
  };
}

function installed(
  version: UpdatesPage["installed"],
  messages: Messages,
): string {
  switch (version.kind) {
    case "development":
      return messages.development;
    case "release":
      return version.version;
  }
}

function lastCheck(
  check: UpdatesPage["lastCheck"],
  messages: Messages,
  format: Format,
): string {
  switch (check.kind) {
    case "never":
      return messages.never;
    case "succeeded":
      return format.dateTime(check.at, "short");
    case "failed":
      return messages.lastCheckFailed(format.dateTime(check.at, "short"));
  }
}

function lastCompleted(
  update: UpdatesPage["lastCompleted"],
  messages: Messages,
  format: Format,
): string {
  switch (update.kind) {
    case "none":
      return messages.none;
    case "completed":
      return messages.completed(
        update.version,
        format.dateTime(update.at, "short"),
      );
  }
}
