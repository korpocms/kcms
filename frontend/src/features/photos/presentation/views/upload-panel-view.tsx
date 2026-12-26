import type { ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { MolDropZone } from "../../../../design-system/molecules/drop-zone/mol-drop-zone.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { OrgEditDialog } from "../../../../design-system/organisms/edit-dialog/org-edit-dialog.tsx";
import {
  OrgSearchFilter,
  type SearchFilterProps,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { photosMessages } from "../messages/photos-messages";

/** An event the upload panel offers. */
export type EventChoiceRow = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
};

/** A semester to filter by: its ID and name, such as "WS 2026/27". */
export type SemesterRow = { readonly id: string; readonly name: string };

/**
 * The upload panel, the same wherever it opens (PRD 013): closed, or open
 * with its search and semester filter, unless semesters are unknown, the
 * latest events or those the filters find, the chosen event, how many
 * photos are chosen, and whether both are there for "Hochladen".
 */
export type UploadPanelState =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly query: string;
      readonly semester:
        | { readonly kind: "unknown" }
        | {
            readonly kind: "known";
            readonly selectedIds: readonly string[];
            readonly semesters: readonly SemesterRow[];
          };
      readonly choices:
        | { readonly kind: "loading" }
        | { readonly kind: "failed" }
        | {
            readonly kind: "loaded";
            readonly events: readonly EventChoiceRow[];
            readonly isSuggestion: boolean;
          };
      readonly selectedId: string | null;
      readonly fileCount: number;
      readonly isReady: boolean;
    };

/** What the pages that open the upload panel pass on to it. */
export type UploadPanelProps = {
  readonly state: UploadPanelState;
  readonly onQueryChange: (query: string) => void;
  readonly onSemesterChange: (semesterIds: readonly string[]) => void;
  readonly onSelect: (eventId: string) => void;
  readonly onFiles: (files: readonly File[]) => void;
  readonly onClearFiles: () => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

type Messages = (typeof photosMessages)["de-DE"];

type Open = Extract<UploadPanelState, { kind: "open" }>;

/**
 * The side panel that uploads photos: it collects the event, found by its
 * title and semester, and the photos, and only "Hochladen" uploads them.
 * The photo overview and an album open the same panel.
 */
export function UploadPanelView(props: UploadPanelProps): ReactNode {
  const messages = useMessages(photosMessages);
  const format = useFormat();
  const state = props.state;
  switch (state.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <OrgEditDialog
          isOpen
          presentation="side-panel"
          title={messages.picker.title}
          description={messages.picker.description}
          submitLabel={messages.picker.submit}
          cancelLabel={messages.picker.cancel}
          submitState={submitState(state.isReady)}
          onSubmit={props.onSubmit}
          onClose={props.onClose}
          fields={
            <>
              <OrgSearchFilter {...eventSearch(state, props, messages)} />
              {choices(state, props, messages, format)}
              <MolDropZone
                text={messages.picker.dropText}
                pickLabel={messages.picker.pick}
                dropText={messages.picker.dropping}
                accept="images"
                onAdd={props.onFiles}
              />
              {chosenFiles(state.fileCount, props, messages)}
            </>
          }
        />
      );
  }
}

function eventSearch(
  state: Open,
  props: UploadPanelProps,
  messages: Messages,
): SearchFilterProps {
  const search = {
    label: messages.picker.search,
    shortcutLabels: messages.search.shortcut,
    placeholder: messages.picker.searchExample,
    query: state.query,
    onQueryChange: props.onQueryChange,
  };
  const semester = state.semester;
  switch (semester.kind) {
    case "unknown":
      return { search };
    case "known": {
      const every = semester.semesters.map((entry) => entry.id);
      return {
        search,
        filter: {
          label: messages.search.filter.label,
          selectAll: messages.search.filter.selectAll,
          only: messages.search.filter.only,
          sections: [
            {
              kind: "multi",
              id: "semester",
              title: messages.filter.semester,
              selectedIds: semester.selectedIds,
              defaultIds: every,
              options: semester.semesters.map((entry) => ({
                id: entry.id,
                label: entry.name,
              })),
              onChange: props.onSemesterChange,
            },
          ],
          reset: {
            label: messages.search.reset,
            onReset: () => props.onSemesterChange(every),
          },
          tagLabels: {
            edit: messages.search.filter.tagLabels.edit,
            remove: messages.search.filter.tagLabels.remove,
          },
        },
      };
    }
  }
}

function chosenFiles(
  count: number,
  props: UploadPanelProps,
  messages: Messages,
): ReactNode {
  switch (count === 0) {
    case true:
      return (
        <AtomText text={messages.picker.noFiles} font="body" color="muted" />
      );
    case false:
      return (
        <>
          <AtomText text={messages.picker.files(count)} font="body" />
          <AtomButton
            label={messages.picker.clear}
            appearance="secondary"
            onPress={props.onClearFiles}
          />
        </>
      );
  }
}

function submitState(isReady: boolean): "enabled" | "disabled" {
  switch (isReady) {
    case true:
      return "enabled";
    case false:
      return "disabled";
  }
}

function choices(
  state: Open,
  props: UploadPanelProps,
  messages: Messages,
  format: Format,
): ReactNode {
  const choices = state.choices;
  switch (choices.kind) {
    case "loading":
      return <AtomSkeleton shape="block" label={messages.picker.loading} />;
    case "failed":
      return <MolNotice tone="danger" text={messages.picker.loadFailed} />;
    case "loaded":
      switch (choices.events.length === 0) {
        case true:
          return (
            <AtomText
              text={messages.picker.noMatch}
              font="body"
              color="muted"
            />
          );
        case false:
          return (
            <MolRadioGroup
              label={messages.picker.events}
              hint={suggestionHint(choices.isSuggestion, messages)}
              value={state.selectedId}
              onChange={props.onSelect}
              options={choices.events.map((event) => ({
                value: event.eventId,
                label: event.title,
                description: messages.picker.detail(
                  format.date(dayOf(event.firstDay), "long"),
                  messages.picker.count(event.photoCount),
                ),
              }))}
            />
          );
      }
  }
}

function suggestionHint(
  isSuggestion: boolean,
  messages: Messages,
): string | undefined {
  switch (isSuggestion) {
    case true:
      return messages.picker.suggestions;
    case false:
      return undefined;
  }
}

/** The local midnight of a day in the form YYYY-MM-DD, for formatting. */
function dayOf(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}
