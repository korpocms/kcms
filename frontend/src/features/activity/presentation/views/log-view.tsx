import type { ReactElement } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import { useFormat } from "../../../../core/i18n/public-api/format";
import { AtomBadge } from "../../../../design-system/atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../../../design-system/atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgDataTable } from "../../../../design-system/organisms/data-table/org-data-table.tsx";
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
 * An entry as a row of the log.
 */
export type LogRow = {
  readonly id: string;
  readonly time: Date;
  readonly level: LogRowLevel;
  readonly channel: string;
  readonly message: string;
  /** Who caused the entry: a user, by ID, or the system. */
  readonly actor:
    | { readonly kind: "system" }
    | { readonly kind: "user"; readonly id: string };
};

/**
 * Whether older entries exist and what loading them is doing: there are
 * none, they can be loaded, they are loading, or loading them failed.
 */
export type LogMore = "none" | "available" | "loading" | "failed";

/**
 * What the log shows. The retry and refresh buttons are pending while
 * the entries are loaded anew.
 */
export type LogState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed"; readonly retry: "enabled" | "pending" }
    | { readonly kind: "empty" }
    | {
        readonly kind: "loaded";
        readonly rows: readonly LogRow[];
        readonly more: LogMore;
      };
};

type Messages = (typeof activityMessages)["de-DE"]["log"];

type Format = ReturnType<typeof useFormat>;

type Props = {
  state: LogState;
  onRefresh: () => void;
  onRetry: () => void;
  onLoadMore: () => void;
};

const COLUMN_IDS = ["time", "level", "channel", "message", "actor"] as const;

/**
 * The technical log of ADR 035: its entries newest first as a table,
 * with older entries loaded page by page.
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
          secondaryActions={[
            { label: messages.refresh, onPress: props.onRefresh },
          ]}
        />
      }
      content={content(props, messages, format)}
      footer={footer(props, messages, format)}
    />
  );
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
          }))}
          empty={empty}
        />
      );
  }
}

function actor(who: LogRow["actor"], messages: Messages): string {
  switch (who.kind) {
    case "system":
      return messages.system;
    case "user":
      return who.id;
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
