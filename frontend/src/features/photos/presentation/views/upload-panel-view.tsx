import type { ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../../../design-system/atoms/upload-button/atom-upload-button.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { AtomChoiceCard } from "../../../../design-system/atoms/choice-card/atom-choice-card.tsx";
import { MolPreviewGrid } from "../../../../design-system/molecules/preview-grid/mol-preview-grid.tsx";
import { OrgItemList } from "../../../../design-system/organisms/item-list/org-item-list.tsx";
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
 * with the chosen event, none, or still loading; whether the choice of
 * the event lies over the panel, with its search and semester filter,
 * unless semesters are unknown, and the latest events or those the
 * filters find; how many photos are chosen; and whether both are there
 * for "Hochladen".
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
      readonly selectedId: string | undefined;
      readonly selected:
        | { readonly kind: "none" }
        | { readonly kind: "loading" }
        | { readonly kind: "chosen"; readonly event: EventChoiceRow };
      readonly isChoosing: boolean;
      readonly fileCount: number;
      /** The chosen photos as previews in the browser, not sent yet. */
      readonly previews: readonly {
        readonly id: string;
        readonly src: string;
        readonly name: string;
      }[];
      readonly isReady: boolean;
    };

/** What the pages that open the upload panel pass on to it. */
export type UploadPanelProps = {
  readonly state: UploadPanelState;
  readonly onQueryChange: (query: string) => void;
  readonly onSemesterChange: (semesterIds: readonly string[]) => void;
  readonly onSelect: (eventId: string) => void;
  /** Opens the choice of the event on top of the panel. */
  readonly onChoose: () => void;
  /** Closes the choice and keeps the event chosen before. */
  readonly onChooseCancel: () => void;
  readonly onFiles: (files: readonly File[]) => void;
  readonly onRemoveFile: (id: string) => void;
  readonly onClearFiles: () => void;
  readonly onSubmit: () => void;
  readonly onClose: () => void;
};

type Messages = (typeof photosMessages)["de-DE"];

type Open = Extract<UploadPanelState, { kind: "open" }>;

/**
 * The side panel that uploads photos: it shows the chosen event as a card,
 * collects the photos, and only "Hochladen" uploads them. "Ändern" opens
 * the choice of the event as a second panel on top, and without an event
 * both open at once: a search with the events it finds, where a press
 * chooses one; its × keeps the event before, and a press outside closes
 * both panels. The whole panel takes photos dropped on it, and a button
 * chooses them; they show as small previews, each with an × that removes
 * it, before anything is sent. The photo overview and an album open the
 * same panel.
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
          dropTarget={{
            label: messages.picker.dropping,
            onDrop: props.onFiles,
          }}
          fields={
            <>
              {chosenEvent(state, props, messages, format)}
              <AtomText text={messages.picker.photos} font="label" />
              <AtomText
                text={messages.picker.dropHint}
                font="body-small"
                color="muted"
              />
              <AtomUploadButton
                label={messages.picker.pickPhotos}
                accept="images"
                isMultiple
                onSelect={props.onFiles}
              />
              {chosenFiles(state, props, messages)}
              {eventChoice(state, props, messages, format)}
            </>
          }
        />
      );
  }
}

// The choice opens as a second panel on top of the upload panel: its ×
// and Escape close only the choice, a press outside both panels.
function eventChoice(
  state: Open,
  props: UploadPanelProps,
  messages: Messages,
  format: Format,
): ReactNode {
  switch (state.isChoosing) {
    case false:
      return null;
    case true:
      return (
        <AtomModal
          isOpen
          presentation="side-panel"
          title={messages.picker.choose}
          onClose={props.onChooseCancel}
          onPressOutside={props.onClose}
          actions={
            <AtomButton
              label={messages.picker.close}
              glyph={glyphs.close}
              appearance="quiet"
              onPress={props.onChooseCancel}
            />
          }
        >
          <OrgSearchFilter {...eventSearch(state, props, messages)} />
          {choices(state, props, messages, format)}
        </AtomModal>
      );
  }
}

function chosenEvent(
  state: Open,
  props: UploadPanelProps,
  messages: Messages,
  format: Format,
): ReactNode {
  const selected = state.selected;
  switch (selected.kind) {
    case "none":
      return (
        <AtomButton
          label={messages.picker.choose}
          appearance="secondary"
          onPress={props.onChoose}
        />
      );
    case "loading":
      return <AtomSkeleton shape="block" label={messages.picker.loading} />;
    case "chosen":
      return (
        <AtomChoiceCard
          label={messages.picker.events}
          title={selected.event.title}
          detail={eventDetail(selected.event, messages, format)}
          glyph={glyphs.calendar}
          actionLabel={messages.picker.change}
          onPress={props.onChoose}
        />
      );
  }
}

function eventDetail(
  event: EventChoiceRow,
  messages: Messages,
  format: Format,
): string {
  return messages.picker.detail(
    format.date(dayOf(event.firstDay), "long"),
    messages.picker.count(event.photoCount),
  );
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
    autoFocus: true,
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
  state: Open,
  props: UploadPanelProps,
  messages: Messages,
): ReactNode {
  switch (state.fileCount === 0) {
    case true:
      return (
        <AtomText text={messages.picker.noFiles} font="body" color="muted" />
      );
    case false:
      return (
        <>
          <AtomText text={messages.picker.files(state.fileCount)} font="body" />
          <MolPreviewGrid
            label={messages.picker.previews}
            items={state.previews}
            removeLabel={messages.picker.remove}
            onRemove={props.onRemoveFile}
          />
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
            <>
              <AtomText
                text={suggestionHint(choices.isSuggestion, messages)}
                font="label"
                color="muted"
              />
              <OrgItemList
                label={suggestionHint(choices.isSuggestion, messages)}
                emptyText={messages.picker.noMatch}
                selectedId={state.selectedId}
                onSelect={props.onSelect}
                items={choices.events.map((event) => ({
                  id: event.eventId,
                  label: event.title,
                  detail: eventDetail(event, messages, format),
                }))}
              />
            </>
          );
      }
  }
}

function suggestionHint(isSuggestion: boolean, messages: Messages): string {
  switch (isSuggestion) {
    case true:
      return messages.picker.latest;
    case false:
      return messages.picker.found;
  }
}

/** The local midnight of a day in the form YYYY-MM-DD, for formatting. */
function dayOf(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}
