import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomCodeBlock } from "../../../../design-system/atoms/code-block/atom-code-block.tsx";
import { AtomDisclosure } from "../../../../design-system/atoms/disclosure/atom-disclosure.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { OrgConfirmDialog } from "../../../../design-system/organisms/confirm-dialog/org-confirm-dialog.tsx";
import {
  type DataSectionLink,
  type DataSectionRecord,
  type DataSectionRow,
  OrgDataSection,
} from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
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

/** How far an installation is; the site stands still only while paused. */
export type InstallStage = "preparing" | "paused" | "finished";

/** Why the last action did not do what was asked, or none. */
export type UpdatesNotice =
  | "none"
  | "busy"
  | "checkFailed"
  | "installFailed"
  /** Whether the update started is unknown. */
  | "noAnswer"
  | "superseded"
  | "alreadyRunning"
  | "unsuitable";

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
      readonly mode: InstallMode;
    } & KnownUpdate)
  | ({
      readonly kind: "installing";
      readonly stage: InstallStage;
    } & KnownUpdate)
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
  readonly mode: InstallMode;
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
  | {
      readonly kind: "loaded";
      readonly page: UpdatesPage;
      readonly notice: UpdatesNotice;
      readonly check: "enabled" | "pending";
      /** The question before an installation; pending while it starts. */
      readonly confirmation: "closed" | "open" | "pending";
    };

/** Whether found updates start by themselves. */
export type InstallMode = "automatic" | "manual";

/** What saving the chosen mode does to the update that waits. */
export type ModeEffect =
  | { readonly kind: "none" }
  | { readonly kind: "installs"; readonly version: string }
  /** It failed; KCMS tries it again unless it gave up. */
  | { readonly kind: "retries"; readonly version: string };

/** The dialog that changes the mode; chosen is none while it is unknown. */
export type ModeEditor =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly chosen: "none" | InstallMode;
      readonly effect: ModeEffect;
      readonly error: "none" | "failed";
      readonly save: ButtonState;
    };

/** The toast of the last saved mode. */
export type UpdatesToast =
  | { readonly kind: "none" }
  | { readonly kind: "saved"; readonly key: number };

type LoadedState = Extract<UpdatesState, { readonly kind: "loaded" }>;

type Messages = (typeof packagesMessages)["de-DE"]["updates"];

const MODES = ["automatic", "manual"] as const;
/** The selected option for the chosen mode. */
const SELECTED = {
  none: null,
  automatic: "automatic",
  manual: "manual",
} as const;

const DONE = { kind: "glyph", glyph: glyphs.check } as const;
const CURRENT = { kind: "glyph", glyph: glyphs.clock } as const;
/** Keeps the place of the mark, so the names line up. */
const NEXT = { kind: "pending" } as const;

const CONFIRMATION = {
  closed: { isOpen: false, confirmState: "enabled" },
  open: { isOpen: true, confirmState: "enabled" },
  pending: { isOpen: true, confirmState: "pending" },
} as const;

type Props = {
  state: UpdatesState;
  onRetry: () => void;
  onCheck: () => void;
  /** Asks before the installation, also for another attempt. */
  onInstall: () => void;
  onInstallConfirm: () => void;
  onInstallCancel: () => void;
  modeEditor: ModeEditor;
  toast: UpdatesToast;
  onModeOpen: () => void;
  onModeClose: () => void;
  onModeChange: (mode: string) => void;
  onModeSave: () => void;
  /** The address of the updates in the technical log. */
  logHref: string;
};

/**
 * The Updates page (PRD 003): the status of the updates, then the facts
 * of the installation with links to its source code, its licence, and
 * the technical log, and whether updates start by themselves, which a
 * dialog changes, except during an update.
 */
export function UpdatesView(props: Props): ReactElement {
  const messages = useMessages(packagesMessages).updates;
  const format = useFormat();
  return (
    <TemplateProfile
      header={{ title: messages.title }}
      sections={
        <>
          {sections(props, messages, format)}
          {modeDialog(props, messages)}
          <AtomToast state={toastState(props.toast, messages)} />
        </>
      }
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
          <OrgDataSection
            title={messages.mode.title}
            description={messages.mode.unknown}
            rows={[]}
            action={{ label: messages.mode.edit, onPress: props.onModeOpen }}
          />
        </>
      );
    case "loaded":
      return (
        <>
          {notice(state, messages)}
          {pageSections(state, props, messages, format)}
          {modeSection(state.page, props, messages)}
        </>
      );
  }
}

// Without an update, its status heads the facts of the installation.
function pageSections(
  state: LoadedState,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const page = state.page;
  const facts = {
    ...installationFacts(page, props.logHref, messages, format),
    content: checkButton(state, props, messages),
  };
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
    case "installing":
    case "failed":
    case "unsuitable":
      return (
        <>
          {updateSection(status, props, messages, format)}
          {confirmation(status, state, props, messages)}
          <OrgDataSection title={messages.installation} {...facts} />
        </>
      );
  }
}

/** The mode, which stays as it is while an update is under way. */
function modeSection(
  page: UpdatesPage,
  props: Props,
  messages: Messages,
): ReactElement {
  const texts = messages.mode;
  const section = {
    title: texts.title,
    rows: [{ label: texts.names[page.mode], value: texts.texts[page.mode] }],
  };
  switch (page.status.kind) {
    case "installing":
      return <OrgDataSection {...section} />;
    case "upToDate":
    case "neverChecked":
    case "checkFailed":
    case "development":
    case "available":
    case "failed":
    case "unsuitable":
      return (
        <OrgDataSection
          {...section}
          action={{ label: texts.edit, onPress: props.onModeOpen }}
        />
      );
  }
}

function modeDialog(props: Props, messages: Messages): ReactNode {
  const editor = props.modeEditor;
  const texts = messages.mode;
  switch (editor.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen={true}
          title={texts.title}
          notice={modeFailure(editor.error, messages)}
          fields={
            <>
              <MolRadioGroup
                label={texts.question}
                options={MODES.map((mode) => ({
                  value: mode,
                  label: texts.names[mode],
                  description: texts.texts[mode],
                }))}
                value={SELECTED[editor.chosen]}
                onChange={props.onModeChange}
              />
              {modeEffect(editor.effect, messages)}
            </>
          }
          submitLabel={texts.save}
          cancelLabel={texts.cancel}
          submitState={editor.save}
          onSubmit={props.onModeSave}
          onClose={props.onModeClose}
        />
      );
  }
}

function modeFailure(error: "none" | "failed", messages: Messages): ReactNode {
  switch (error) {
    case "none":
      return undefined;
    case "failed":
      return <MolNotice tone="danger" text={messages.mode.failed} />;
  }
}

function modeEffect(effect: ModeEffect, messages: Messages): ReactNode {
  switch (effect.kind) {
    case "none":
      return null;
    case "installs":
    case "retries":
      return (
        <MolNotice
          tone="info"
          text={messages.mode[effect.kind](effect.version)}
        />
      );
  }
}

function toastState(toast: UpdatesToast, messages: Messages): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.mode.saved,
      };
  }
}

function updateSection(
  status: Extract<UpdatesStatus, KnownUpdate>,
  props: Props,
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
          content={
            <AtomButton
              label={messages.install}
              appearance="primary"
              onPress={props.onInstall}
            />
          }
        />
      );
    case "installing":
      return (
        <OrgDataSection
          title={texts.installing(status.version)}
          rows={stages(status.stage, messages)}
          links={changes(status, messages)}
          content={
            // A status: assistive technology announces each new stage.
            <MolNotice tone="info" text={messages.stageTexts[status.stage]} />
          }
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
            <>
              <AtomDisclosure label={messages.details} appearance="detail">
                <AtomCodeBlock code={status.detail} label={messages.details} />
              </AtomDisclosure>
              <AtomButton
                label={messages.retry}
                appearance="primary"
                onPress={props.onInstall}
              />
            </>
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

/** Every stage with its state, up to the one the installation is in. */
function stages(
  current: InstallStage,
  messages: Messages,
): readonly DataSectionRow[] {
  const { done, current: running, next } = messages.stageStates;
  const row = (
    stage: InstallStage,
    name: string,
    mark: DataSectionRecord["mark"],
  ): DataSectionRow => ({
    label: messages.stages[stage],
    value: { name, mark },
  });
  switch (current) {
    case "preparing":
      return [
        row("preparing", running, CURRENT),
        row("paused", next, NEXT),
        row("finished", next, NEXT),
      ];
    case "paused":
      return [
        row("preparing", done, DONE),
        row("paused", running, CURRENT),
        row("finished", next, NEXT),
      ];
    case "finished":
      return [
        row("preparing", done, DONE),
        row("paused", done, DONE),
        row("finished", done, DONE),
      ];
  }
}

/** The question before an installation, the same for another attempt. */
function confirmation(
  status: Extract<UpdatesStatus, KnownUpdate>,
  state: LoadedState,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (status.kind) {
    case "installing":
    case "unsuitable":
      return null;
    case "available":
    case "failed":
      return (
        <OrgConfirmDialog
          {...CONFIRMATION[state.confirmation]}
          title={messages.confirm.title(status.version)}
          description={messages.confirm.text}
          facts={[
            {
              label: messages.confirm.from,
              value: installed(state.page.installed, messages),
            },
            { label: messages.confirm.to, value: status.version },
            {
              label: messages.confirm.changes,
              value: messages.confirm.changesLink,
              href: status.changesUrl,
            },
          ]}
          confirmLabel={messages.install}
          cancelLabel={messages.confirm.cancel}
          tone="primary"
          onConfirm={props.onInstallConfirm}
          onClose={props.onInstallCancel}
        />
      );
  }
}

/** Why the last action failed; what a running update shows says more. */
function notice(state: LoadedState, messages: Messages): ReactNode {
  switch (state.page.status.kind) {
    case "installing":
      return null;
    case "upToDate":
    case "neverChecked":
    case "checkFailed":
    case "development":
    case "available":
    case "failed":
    case "unsuitable":
      switch (state.notice) {
        case "none":
          return null;
        case "checkFailed":
        case "installFailed":
          return (
            <MolNotice tone="danger" text={messages.notices[state.notice]} />
          );
        case "busy":
        case "noAnswer":
        case "superseded":
        case "alreadyRunning":
        case "unsuitable":
          return (
            <MolNotice tone="info" text={messages.notices[state.notice]} />
          );
      }
  }
}

/** Nothing to look for in the development version or during an update. */
function checkButton(
  state: LoadedState,
  props: Props,
  messages: Messages,
): ReactNode {
  switch (state.page.status.kind) {
    case "development":
    case "installing":
      return undefined;
    case "upToDate":
    case "neverChecked":
    case "checkFailed":
    case "available":
    case "failed":
    case "unsuitable":
      return (
        <AtomButton
          label={messages.check}
          appearance="secondary"
          state={state.check}
          onPress={props.onCheck}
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
