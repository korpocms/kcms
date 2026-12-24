import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import type { ButtonState } from "../../../../design-system/atoms/button/state/button-state.ts";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import type { TableRow } from "../../../../design-system/atoms/table/atom-table.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomToast } from "../../../../design-system/atoms/toast/atom-toast.tsx";
import type { ToastState } from "../../../../design-system/atoms/toast/state/toast-state.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataSection } from "../../../../design-system/organisms/data-section/org-data-section.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import { TemplateEmbedded } from "../../../../design-system/templates/embedded/template-embedded.tsx";
import { filesMessages } from "../messages/files-messages";
import { filesSettingsMessages } from "../messages/files-settings-messages";
import {
  type ActivityItem,
  activityDetail,
  activityPerson,
} from "./activity-text";

export type { ActivityItem };
import { fileSize } from "./file-size";

/**
 * The form of the Dateiablage settings: the months the activity log
 * keeps its entries, as typed.
 */
export type FilesSettingsForm = {
  readonly retentionMonths: string;
  /** Whether the months are no whole number from 1 to 120. */
  readonly retentionError: "none" | "invalid";
  readonly notice: "none" | "save-failed";
  readonly saveState: ButtonState;
};

/**
 * What the Dateiablage section of the configuration shows: the settings,
 * the bytes per Ablage with the free space, unknown when the host does
 * not tell, the activity log loaded so far, and the toast of the last
 * save. more says whether an older page can be loaded, and is.
 */
export type FilesSettingsState = {
  readonly content:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "loaded"; readonly form: FilesSettingsForm };
  readonly usage:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly roots: readonly {
          readonly id: string;
          readonly name: string;
          readonly size: number;
        }[];
        readonly free:
          | { readonly kind: "unknown" }
          | { readonly kind: "known"; readonly bytes: number };
      };
  readonly activity:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | {
        readonly kind: "loaded";
        readonly entries: readonly ActivityItem[];
        readonly list: "empty" | "loaded";
        readonly more: "none" | "available" | "loading";
      };
  readonly toast:
    | { readonly kind: "none" }
    | { readonly kind: "saved"; readonly key: number };
};

type Messages = (typeof filesSettingsMessages)["de-DE"];
type SizeMessages = (typeof filesMessages)["de-DE"];

type Props = {
  state: FilesSettingsState;
  onRetentionMonthsChange: (months: string) => void;
  onSave: () => void;
  onLoadMore: () => void;
};

/**
 * The title and description of the Dateiablage section, for the page
 * that places it.
 */
export function useFilesSettingsIntro(): {
  title: string;
  description: string;
} {
  const messages = useMessages(filesSettingsMessages);
  return { title: messages.title, description: messages.description };
}

/**
 * The fields of the Dateiablage section of the configuration: the
 * retention of the activity log, the storage per Ablage, and the
 * activity log, newest first, loaded a page at a time.
 */
export function FilesSettingsView(props: Props): ReactElement {
  const messages = useMessages(filesSettingsMessages);
  const sizes = useMessages(filesMessages);
  const format = useFormat();
  return (
    <TemplateEmbedded
      content={
        <>
          {content(props, messages)}
          {usage(props.state.usage, messages, sizes, format)}
          {activity(props, messages, sizes, format)}
        </>
      }
      overlay={null}
      toast={<AtomToast state={toastState(props.state.toast, messages)} />}
    />
  );
}

/** The ids of the activity log's columns, one per cell of a row. */
const COLUMNS = {
  occurredAt: "occurredAt",
  person: "person",
  action: "action",
  path: "path",
  detail: "detail",
} as const;

function content(props: Props, messages: Messages): ReactNode {
  const state = props.state.content;
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "loaded":
      return (
        <>
          <MolTextField
            label={messages.retention}
            value={state.form.retentionMonths}
            hint={messages.retentionHint}
            autoComplete="off"
            error={retentionError(state.form.retentionError, messages)}
            onChange={props.onRetentionMonthsChange}
          />
          {saveNotice(state.form.notice, messages)}
          <AtomButton
            label={messages.save}
            appearance="primary"
            state={state.form.saveState}
            onPress={props.onSave}
          />
        </>
      );
  }
}

function retentionError(
  error: FilesSettingsForm["retentionError"],
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "invalid":
      return messages.retentionInvalid;
  }
}

function saveNotice(
  notice: FilesSettingsForm["notice"],
  messages: Messages,
): ReactNode {
  switch (notice) {
    case "none":
      return null;
    case "save-failed":
      return <MolNotice tone="danger" text={messages.saveFailed} />;
  }
}

function usage(
  state: FilesSettingsState["usage"],
  messages: Messages,
  sizes: SizeMessages,
  format: Format,
): ReactNode {
  switch (state.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.usage.failed} />;
    case "loaded":
      return (
        <OrgDataSection
          title={messages.usage.title}
          rows={state.roots.map((root) => ({
            label: root.name,
            value: fileSize(root.size, sizes, format),
          }))}
          content={free(state.free, messages, sizes, format)}
        />
      );
  }
}

function free(
  state: Extract<FilesSettingsState["usage"], { kind: "loaded" }>["free"],
  messages: Messages,
  sizes: SizeMessages,
  format: Format,
): ReactNode {
  switch (state.kind) {
    case "unknown":
      return undefined;
    case "known":
      return (
        <AtomText
          text={messages.usage.free(fileSize(state.bytes, sizes, format))}
          font="body"
          color="muted"
          element="p"
        />
      );
  }
}

function activity(
  props: Props,
  messages: Messages,
  sizes: SizeMessages,
  format: Format,
): ReactNode {
  const state = props.state.activity;
  switch (state.kind) {
    case "loading":
      return activityTable([], "loading", messages);
    case "failed":
      return <MolNotice tone="danger" text={messages.activity.failed} />;
    case "loaded":
      return (
        <>
          <AtomText text={messages.activity.title} font="label" element="h3" />
          {activityTable(
            state.entries.map((entry) =>
              activityRow(entry, messages, sizes, format),
            ),
            state.list,
            messages,
          )}
          {moreButton(state.more, props, messages)}
        </>
      );
  }
}

function activityTable(
  rows: readonly TableRow[],
  list: "loading" | "empty" | "loaded",
  messages: Messages,
): ReactElement {
  return (
    <OrgDataTable
      label={messages.activity.title}
      columns={[
        {
          id: COLUMNS.occurredAt,
          label: messages.activity.columns.occurredAt,
        },
        { id: COLUMNS.person, label: messages.activity.columns.person },
        { id: COLUMNS.action, label: messages.activity.columns.action },
        { id: COLUMNS.path, label: messages.activity.columns.path },
        { id: COLUMNS.detail, label: messages.activity.columns.detail },
      ]}
      rows={rows}
      state={list}
      loadingLabel={messages.loading}
      empty={
        <AtomText text={messages.activity.empty} font="body" color="muted" />
      }
    />
  );
}

function moreButton(
  more: Extract<FilesSettingsState["activity"], { kind: "loaded" }>["more"],
  props: Props,
  messages: Messages,
): ReactNode {
  switch (more) {
    case "none":
      return null;
    case "available":
    case "loading":
      return (
        <AtomButton
          label={messages.activity.more}
          appearance="secondary"
          state={moreState(more)}
          onPress={props.onLoadMore}
        />
      );
  }
}

function moreState(more: "available" | "loading"): ButtonState {
  switch (more) {
    case "available":
      return "enabled";
    case "loading":
      return "pending";
  }
}

function activityRow(
  entry: ActivityItem,
  messages: Messages,
  sizes: SizeMessages,
  format: Format,
): TableRow {
  return {
    id: entry.id,
    cells: [
      <AtomText
        key={COLUMNS.occurredAt}
        text={format.dateTime(new Date(entry.occurredAt), "short")}
        font="body"
      />,
      <AtomText
        key={COLUMNS.person}
        text={activityPerson(entry, messages)}
        font="body"
      />,
      <AtomText
        key={COLUMNS.action}
        text={messages.activity.actions[entry.action]}
        font="body"
      />,
      <AtomText key={COLUMNS.path} text={entry.path} font="body" />,
      <AtomText
        key={COLUMNS.detail}
        text={activityDetail(entry, messages, sizes, format)}
        font="body"
      />,
    ],
  };
}

function toastState(
  toast: FilesSettingsState["toast"],
  messages: Messages,
): ToastState {
  switch (toast.kind) {
    case "none":
      return { status: "none" };
    case "saved":
      return {
        status: "shown",
        key: String(toast.key),
        message: messages.saved,
      };
  }
}
