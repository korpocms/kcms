import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { AtomModal } from "../../../../design-system/atoms/modal/atom-modal.tsx";
import { AtomSkeleton } from "../../../../design-system/atoms/skeleton/atom-skeleton.tsx";
import { AtomText } from "../../../../design-system/atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../../../design-system/atoms/upload-button/atom-upload-button.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { MolRadioGroup } from "../../../../design-system/molecules/radio-group/mol-radio-group.tsx";
import { MolSearchField } from "../../../../design-system/molecules/search-field/mol-search-field.tsx";
import { OrgCoverGrid } from "../../../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { photosMessages } from "../messages/photos-messages";

/**
 * An album on the page "Fotos": the event's title and first day, in the
 * form YYYY-MM-DD, the number of its photos, its address, and the address
 * of its cover.
 */
export type AlbumRow = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
  readonly href: string;
  readonly coverUrl: string;
};

/** An event the upload dialog offers. */
export type EventChoiceRow = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
};

/**
 * What the page "Fotos" shows: the albums the search lets through, none
 * at all, or none matching the search; the search; and the dialog that
 * asks for the event before photos are chosen, with the latest events
 * or those its search finds.
 */
export type AlbumsState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "empty"; readonly canUpload: boolean }
    | { readonly kind: "noMatch"; readonly canUpload: boolean }
    | {
        readonly kind: "loaded";
        readonly albums: readonly AlbumRow[];
        readonly canUpload: boolean;
      };
  readonly query: string;
  readonly picker:
    | { readonly kind: "closed" }
    | {
        readonly kind: "open";
        readonly query: string;
        readonly choices:
          | { readonly kind: "loading" }
          | { readonly kind: "failed" }
          | {
              readonly kind: "loaded";
              readonly events: readonly EventChoiceRow[];
              readonly isSuggestion: boolean;
            };
        readonly selectedId: string | null;
      };
};

type Messages = (typeof photosMessages)["de-DE"];

type Props = {
  state: AlbumsState;
  onQueryChange: (query: string) => void;
  onUpload: () => void;
  onPickerQueryChange: (query: string) => void;
  onPickerSelect: (eventId: string) => void;
  onPickerFiles: (files: readonly File[]) => void;
  onPickerClose: () => void;
};

/**
 * The page "Fotos": every event with photos as a card, newest first, a
 * search by title, and "Fotos hochladen", which first asks for the event.
 */
export function AlbumsView(props: Props): ReactElement {
  const messages = useMessages(photosMessages);
  const format = useFormat();
  return (
    <TemplateCollection
      header={
        <OrgPageHeader
          title={messages.title}
          description={messages.description}
          primaryAction={uploadAction(props, messages)}
        />
      }
      toolbarSearch={
        <MolSearchField
          label={messages.albums.search}
          value={props.state.query}
          onChange={props.onQueryChange}
        />
      }
      content={content(props, messages, format)}
      overlays={picker(props, messages, format)}
    />
  );
}

function uploadAction(
  props: Props,
  messages: Messages,
): { label: string; onPress: () => void } | undefined {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
    case "failed":
      return undefined;
    case "empty":
    case "noMatch":
    case "loaded":
      switch (list.canUpload) {
        case true:
          return { label: messages.upload, onPress: props.onUpload };
        case false:
          return undefined;
      }
  }
}

function content(props: Props, messages: Messages, format: Format): ReactNode {
  const list = props.state.list;
  switch (list.kind) {
    case "loading":
      return (
        <OrgCoverGrid
          label={messages.albums.label}
          cards={[]}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return <MolNotice tone="danger" text={messages.loadFailed} />;
    case "empty":
      return (
        <OrgEmptyState
          glyph={glyphs.images}
          title={messages.albums.emptyTitle}
          message={emptyMessage(list.canUpload, messages)}
          action={uploadAction(props, messages)}
        />
      );
    case "noMatch":
      return (
        <AtomText
          text={messages.albums.noMatch(props.state.query)}
          font="body"
          color="muted"
        />
      );
    case "loaded":
      return (
        <OrgCoverGrid
          label={messages.albums.label}
          cards={list.albums.map((album) => ({
            id: album.eventId,
            title: album.title,
            href: album.href,
            coverUrl: album.coverUrl,
            details: [
              format.date(dayOf(album.firstDay), "long"),
              messages.albums.count(album.photoCount),
            ],
          }))}
        />
      );
  }
}

function emptyMessage(canUpload: boolean, messages: Messages): string {
  switch (canUpload) {
    case true:
      return messages.albums.emptyMessageUpload;
    case false:
      return messages.albums.emptyMessage;
  }
}

function picker(props: Props, messages: Messages, format: Format): ReactNode {
  const picker = props.state.picker;
  switch (picker.kind) {
    case "closed":
      return null;
    case "open":
      return (
        <AtomModal
          isOpen
          title={messages.picker.title}
          description={messages.picker.description}
          onClose={props.onPickerClose}
          footer={
            <>
              <AtomButton
                label={messages.picker.cancel}
                appearance="secondary"
                onPress={props.onPickerClose}
              />
              <AtomUploadButton
                label={messages.picker.choose}
                accept="images"
                appearance="primary"
                isMultiple
                state={chooseState(picker.selectedId)}
                onSelect={props.onPickerFiles}
              />
            </>
          }
        >
          <MolSearchField
            label={messages.picker.search}
            value={picker.query}
            onChange={props.onPickerQueryChange}
          />
          {choices(picker, props, messages, format)}
        </AtomModal>
      );
  }
}

function chooseState(selectedId: string | null): "enabled" | "disabled" {
  switch (selectedId === null) {
    case true:
      return "disabled";
    case false:
      return "enabled";
  }
}

function choices(
  picker: Extract<AlbumsState["picker"], { kind: "open" }>,
  props: Props,
  messages: Messages,
  format: Format,
): ReactNode {
  const choices = picker.choices;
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
              value={picker.selectedId}
              onChange={props.onPickerSelect}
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
