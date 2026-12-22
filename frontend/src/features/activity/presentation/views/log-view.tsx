import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomCodeBlock } from "../../../../design-system/atoms/code-block/atom-code-block.tsx";
import { AtomSelect } from "../../../../design-system/atoms/select/atom-select.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolCopyButton } from "../../../../design-system/molecules/copy-button/mol-copy-button.tsx";
import { MolDateField } from "../../../../design-system/molecules/date-field/mol-date-field.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolTextField } from "../../../../design-system/molecules/text-field/mol-text-field.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
import {
  type DescriptionListRow,
  OrgDescriptionList,
} from "../../../../design-system/organisms/description-list/org-description-list.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { activityMessages } from "../messages/activity-messages";

/**
 * The PSR-3 level of an entry, from the most to the least severe.
 */
export type LogRowLevel =
  | "emergency"
  | "alert"
  | "critical"
  | "error"
  | "warning"
  | "notice"
  | "info"
  | "debug";

/**
 * The user who caused an entry: by name, deleted, or without a name
 * because the names could not be read. shortId is the start and end of
 * the user ID, such as b41e…9a07.
 */
export type LogUserActor =
  | { readonly kind: "user"; readonly name: string; readonly shortId: string }
  | { readonly kind: "deleted"; readonly shortId: string }
  | { readonly kind: "unnamed"; readonly shortId: string };

/**
 * One detail of an expanded entry. Context and parameters are JSON
 * text.
 */
export type LogDetailItem =
  | { readonly kind: "correlation"; readonly id: string }
  | { readonly kind: "actor"; readonly actor: LogUserActor }
  | { readonly kind: "event"; readonly event: string }
  | { readonly kind: "params"; readonly params: string }
  | { readonly kind: "expiresAt"; readonly time: Date }
  | { readonly kind: "context"; readonly context: string };

/**
 * An entry as a row of the log.
 */
export type LogRow = {
  readonly id: string;
  readonly time: Date;
  readonly level: LogRowLevel;
  readonly channel: string;
  readonly message: string;
  /** Who caused the entry: a user or the system. */
  readonly actor: { readonly kind: "system" } | LogUserActor;
  /** The details shown while the row is expanded, in their order. */
  readonly detail: readonly LogDetailItem[];
};

/**
 * Whether older entries exist and what loading them is doing: there are
 * none, they can be loaded, they are loading, or loading them failed.
 */
export type LogMore = "none" | "available" | "loading" | "failed";

/**
 * The filter above the log. Empty text means no restriction; days have
 * the form YYYY-MM-DD. The correlation ID is the text as typed, with an
 * error while it is not 32 characters of 0–9 and a–f.
 */
export type LogFilterBar = {
  /** The least severe level shown. */
  readonly minLevel: LogRowLevel;
  readonly channel: string;
  /** The channels to choose from, apart from all of them. */
  readonly channels: readonly string[];
  readonly from: string;
  readonly to: string;
  readonly correlation: string;
  readonly correlationError: "none" | "malformed";
};

/**
 * The export of the entries the filter matches. The menu names the
 * filter: its level, its channel or all, and its days, each optional;
 * while the file downloads, its button is pending, and a failed download
 * keeps the menu open with a notice. After a download, the page tells
 * whether the file is complete or a limit cut it at the time of its
 * oldest entry.
 */
export type LogExportState = {
  readonly menu:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly download: "enabled" | "pending";
        readonly failed: boolean;
      };
  readonly summary: {
    readonly minLevel: LogRowLevel;
    readonly channel:
      | { readonly kind: "all" }
      | { readonly kind: "one"; readonly name: string };
    readonly range:
      | { readonly kind: "all" }
      | { readonly kind: "since"; readonly from: Date }
      | { readonly kind: "until"; readonly to: Date }
      | { readonly kind: "between"; readonly from: Date; readonly to: Date };
  };
  readonly result:
    | { readonly kind: "none" }
    | { readonly kind: "complete"; readonly entries: number }
    | { readonly kind: "cutOff"; readonly until: Date };
};

/**
 * What the log shows. The retry and refresh buttons are pending while
 * the entries are loaded anew.
 */
export type LogState = {
  readonly filter: LogFilterBar;
  readonly export: LogExportState;
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed"; readonly retry: "enabled" | "pending" }
    | { readonly kind: "empty" }
    | {
        readonly kind: "loaded";
        readonly rows: readonly LogRow[];
        readonly more: LogMore;
        /** The IDs of the expanded rows. */
        readonly expanded: readonly string[];
        /** A notice above the entries: none, or that names are missing. */
        readonly notice: "none" | "namesUnavailable";
      };
};

type Messages = (typeof activityMessages)["de-DE"]["log"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: LogState;
  onRefresh: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
  /** Gets the value of the chosen option: one of the levels. */
  onMinLevelChange: (level: string) => void;
  onChannelChange: (channel: string) => void;
  onFromChange: (day: string) => void;
  onToChange: (day: string) => void;
  onCorrelationChange: (text: string) => void;
  onReset: () => void;
  onExpandedChange: (expanded: readonly string[]) => void;
  /** Shows every entry with the correlation ID of the given request. */
  onShowRequest: (correlation: string) => void;
  onExportOpen: () => void;
  onExportClose: () => void;
  onExportDownload: () => void;
  /** Sets the last day of the filter to the day a cut export ends at. */
  onExportNarrow: () => void;
};

const COLUMN_IDS = ["time", "level", "channel", "message", "actor"] as const;

/** The value of the channel option that shows every channel. */
const ALL_CHANNELS = "";

/** The levels of the level filter, from the least to the most severe. */
const LEVELS: readonly LogRowLevel[] = [
  "debug",
  "info",
  "notice",
  "warning",
  "error",
  "critical",
  "alert",
  "emergency",
];

/**
 * The technical log of ADR 035: a filter bar, and the entries it
 * matches newest first as a table, with older entries loaded page by
 * page.
 */
export function LogView(props: Props): ReactElement {
  const messages = useMessages(activityMessages).log;
  const format = useFormat();
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
          primaryAction={{
            label: messages.export.open,
            onPress: props.onExportOpen,
          }}
          secondaryActions={[
            { label: messages.refresh, onPress: props.onRefresh },
          ]}
        />
      }
      toolbar={filterBar(props, messages)}
      content={
        <>
          {exportResult(props, messages, format)}
          {exportMenu(props, messages, format)}
          {content(props, messages, format)}
        </>
      }
      footer={footer(props, messages, format)}
    />
  );
}

function filterBar(props: Props, messages: Messages): ReactElement {
  const filter = props.state.filter;
  return (
    <>
      <AtomSelect
        label={messages.minLevel}
        value={filter.minLevel}
        options={LEVELS.map((level) => ({
          value: level,
          label: messages.levels[level],
        }))}
        onChange={props.onMinLevelChange}
      />
      <AtomSelect
        label={messages.channel}
        value={filter.channel}
        options={[
          { value: ALL_CHANNELS, label: messages.allChannels },
          ...filter.channels.map((channel) => ({
            value: channel,
            label: channel,
          })),
        ]}
        onChange={props.onChannelChange}
      />
      <MolDateField
        label={messages.from}
        value={filter.from}
        onChange={props.onFromChange}
      />
      <MolDateField
        label={messages.to}
        value={filter.to}
        onChange={props.onToChange}
      />
      <MolTextField
        label={messages.correlation}
        value={filter.correlation}
        error={correlationError(filter.correlationError, messages)}
        autoComplete="off"
        onChange={props.onCorrelationChange}
      />
      <AtomButton
        label={messages.reset}
        appearance="secondary"
        onPress={props.onReset}
      />
    </>
  );
}

/**
 * The notice after a download: the file is complete, or a limit cut it,
 * with the action that narrows the range to reach older entries.
 */
function exportResult(
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement | undefined {
  const result = props.state.export.result;
  switch (result.kind) {
    case "none":
      return undefined;
    case "complete":
      return (
        <MolNotice
          tone="info"
          text={messages.export.complete(
            result.entries,
            format.number(result.entries),
          )}
        />
      );
    case "cutOff":
      return (
        <>
          <MolNotice
            tone="info"
            text={messages.export.cutOff(format.dateTime(result.until, "long"))}
          />
          <AtomButton
            label={messages.export.narrow(format.date(result.until, "long"))}
            appearance="secondary"
            onPress={props.onExportNarrow}
          />
        </>
      );
  }
}

/**
 * The menu that names the filter and the format of the file before the
 * download.
 */
function exportMenu(
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement {
  const menu = props.state.export.menu;
  const summary = props.state.export.summary;
  const texts = messages.export;
  const dialog = (
    download: "enabled" | "pending",
    failed: boolean,
    isOpen: boolean,
  ): ReactElement => (
    <OrgEditDialog
      isOpen={isOpen}
      title={texts.title}
      notice={exportFailure(failed, texts.failed)}
      fields={
        <>
          <OrgDescriptionList
            rows={[
              {
                label: texts.minLevel,
                value: texts.fromLevel(messages.levels[summary.minLevel]),
              },
              {
                label: texts.channel,
                value: channelSummary(summary.channel, messages),
              },
              {
                label: texts.range,
                value: rangeSummary(summary.range, texts, format),
              },
              { label: texts.format, value: texts.formatValue },
            ]}
          />
          <AtomText text={texts.privacy} font="body" element="p" />
        </>
      }
      submitLabel={texts.download}
      cancelLabel={texts.cancel}
      submitState={download}
      onSubmit={props.onExportDownload}
      onClose={props.onExportClose}
    />
  );
  switch (menu.kind) {
    case "closed":
      return dialog("enabled", false, false);
    case "open":
      return dialog(menu.download, menu.failed, true);
  }
}

function exportFailure(
  failed: boolean,
  text: string,
): ReactElement | undefined {
  switch (failed) {
    case false:
      return undefined;
    case true:
      return <MolNotice tone="danger" text={text} />;
  }
}

function channelSummary(
  channel: LogExportState["summary"]["channel"],
  messages: Messages,
): string {
  switch (channel.kind) {
    case "all":
      return messages.allChannels;
    case "one":
      return channel.name;
  }
}

function rangeSummary(
  range: LogExportState["summary"]["range"],
  texts: Messages["export"],
  format: Format,
): string {
  switch (range.kind) {
    case "all":
      return texts.allDays;
    case "since":
      return texts.since(format.date(range.from, "long"));
    case "until":
      return texts.until(format.date(range.to, "long"));
    case "between":
      return texts.between(
        format.date(range.from, "long"),
        format.date(range.to, "long"),
      );
  }
}

function correlationError(
  error: LogFilterBar["correlationError"],
  messages: Messages,
): string | undefined {
  switch (error) {
    case "none":
      return undefined;
    case "malformed":
      return messages.correlationMalformed;
  }
}

function content(
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement {
  const list = props.state.list;
  const columns = COLUMN_IDS.map((id) => ({ id, label: messages[id] }));
  const empty = (
    <OrgEmptyState
      glyph={glyphs.list}
      title={messages.empty}
      message={messages.emptyMessage}
      action={{ label: messages.reset, onPress: props.onReset }}
    />
  );
  switch (list.kind) {
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.loadFailed} />
          <AtomButton
            label={messages.retry}
            appearance="secondary"
            state={list.retry}
            onPress={props.onRetry}
          />
        </>
      );
    case "loading":
    case "empty":
      return (
        <OrgDataTable
          label={messages.table}
          loadingLabel={messages.loading}
          columns={columns}
          state={list.kind}
          rows={[]}
          empty={empty}
        />
      );
    case "loaded":
      return (
        <>
          {notice(list.notice, messages)}
          <OrgDataTable
            label={messages.table}
            loadingLabel={messages.loading}
            columns={columns}
            state="loaded"
            rows={list.rows.map((row) => ({
              id: row.id,
              cells: [
                format.dateTime(row.time, "short"),
                <AtomBadge
                  key={row.id}
                  label={messages.levels[row.level]}
                  tone={TONES[row.level]}
                />,
                row.channel,
                row.message,
                actor(row.actor, messages),
              ],
              detail: (
                <OrgDescriptionList
                  rows={row.detail.map((item) =>
                    detailRow(item, props, messages, format),
                  )}
                />
              ),
            }))}
            expanded={list.expanded}
            onExpandedChange={props.onExpandedChange}
            detailLabel={messages.details}
            empty={empty}
          />
        </>
      );
  }
}

function notice(
  which: "none" | "namesUnavailable",
  messages: Messages,
): ReactElement | undefined {
  switch (which) {
    case "none":
      return undefined;
    case "namesUnavailable":
      return <MolNotice tone="info" text={messages.namesUnavailable} />;
  }
}

function actor(who: LogRow["actor"], messages: Messages): ReactNode {
  switch (who.kind) {
    case "system":
      return messages.system;
    case "user":
      return who.name;
    case "deleted":
      return messages.deletedUser;
    case "unnamed":
      return <AtomText text={who.shortId} font="code" />;
  }
}

/**
 * A detail of an expanded entry as a term of its description list.
 */
function detailRow(
  item: LogDetailItem,
  props: Props,
  messages: Messages,
  format: Format,
): DescriptionListRow {
  const labels = messages.detail;
  switch (item.kind) {
    case "correlation":
      return {
        label: labels.correlation,
        value: (
          <>
            <AtomText text={item.id} font="code" />
            <AtomButton
              label={labels.showRequest}
              appearance="quiet"
              onPress={() => props.onShowRequest(item.id)}
            />
          </>
        ),
      };
    case "actor":
      return { label: labels.actor, value: userActor(item.actor, messages) };
    case "event":
      return {
        label: labels.event,
        value: <AtomText text={item.event} font="code" />,
      };
    case "params":
      return {
        label: labels.params,
        value: <AtomCodeBlock code={item.params} label={labels.params} />,
      };
    case "expiresAt":
      return {
        label: labels.expiresAt,
        value: <AtomText text={format.date(item.time, "long")} font="body" />,
      };
    case "context":
      return {
        label: labels.context,
        value: (
          <>
            <AtomCodeBlock code={item.context} label={labels.context} />
            <MolCopyButton
              text={item.context}
              copyLabel={labels.copyJson}
              copiedLabel={labels.copied}
              failedLabel={labels.copyFailed}
            />
          </>
        ),
      };
  }
}

/**
 * The user of an entry's details: the name, or that the user was
 * deleted, with the short ID; only the short ID without a name.
 */
function userActor(who: LogUserActor, messages: Messages): ReactElement {
  const id = <AtomText text={who.shortId} font="code" />;
  switch (who.kind) {
    case "user":
      return (
        <>
          <AtomText text={who.name} font="body" />
          {id}
        </>
      );
    case "deleted":
      return (
        <>
          <AtomText text={messages.deletedUser} font="body" />
          {id}
        </>
      );
    case "unnamed":
      return id;
  }
}

function footer(
  props: Props,
  messages: Messages,
  format: Format,
): ReactElement | undefined {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "loaded":
      return (
        <>
          {moreControls(list.more, messages, props.onLoadMore)}
          <AtomText
            text={messages.loaded(
              list.rows.length,
              format.number(list.rows.length),
            )}
            font="body-small"
            color="muted"
            element="p"
          />
        </>
      );
  }
}

function moreControls(
  more: LogMore,
  messages: Messages,
  onLoadMore: () => void,
): ReactElement | undefined {
  const button = (state: "enabled" | "pending"): ReactElement => (
    <AtomButton
      label={messages.loadMore}
      appearance="secondary"
      state={state}
      onPress={onLoadMore}
    />
  );
  switch (more) {
    case "none":
      return undefined;
    case "available":
      return button("enabled");
    case "loading":
      return button("pending");
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.loadMoreFailed} />
          {button("enabled")}
        </>
      );
  }
}

/**
 * The tone of each level's badge. The design system has one danger tone,
 * so error and the levels above it share it; the label tells them apart.
 */
const TONES: Record<LogRowLevel, BadgeToneRole> = {
  emergency: "danger",
  alert: "danger",
  critical: "danger",
  error: "danger",
  warning: "warning",
  notice: "neutral",
  info: "neutral",
  debug: "neutral",
};
