import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { IconGlyph } from "../../../../design-system/icons/icon-glyph.ts";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import { OrgCoverGrid } from "../../../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import type { FilterMenuSection } from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import type {
  SearchFilterFilter,
  SearchFilterResult,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { photosMessages } from "../messages/photos-messages";
import {
  type SemesterRow,
  type UploadPanelProps,
  UploadPanelView,
} from "./upload-panel-view";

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
  /** The parts of the title that matched the search. */
  readonly highlights: readonly HighlightRange[];
  readonly href: string;
  readonly coverUrl: string;
};

/** The albums of one semester, those before the first, or all. */
export type AlbumGroupRow = {
  readonly id: string;
  readonly heading:
    | { readonly kind: "semester"; readonly name: string }
    | { readonly kind: "noSemester" }
    | { readonly kind: "none" };
  readonly albums: readonly AlbumRow[];
};

/** An event the albums are filtered to, chosen from the suggestions. */
export type EventFilterRow = {
  readonly eventId: string;
  readonly title: string;
};

/** What the search suggests to filter by while the user types. */
export type Suggestion =
  | { readonly kind: "semester"; readonly id: string; readonly label: string }
  | {
      readonly kind: "event";
      readonly id: string;
      readonly label: string;
      readonly firstDay: string;
    };

/**
 * What the page "Fotos" shows: the albums the search and the filter let
 * through, grouped by semester or not, none at all, or none matching;
 * the search with its suggestions; and the filter: the semesters, unless
 * semesters are unknown, the events chosen from the suggestions, and the
 * grouping.
 */
export type AlbumsState = {
  readonly list:
    | { readonly kind: "loading" }
    | { readonly kind: "failed" }
    | { readonly kind: "empty"; readonly canUpload: boolean }
    | { readonly kind: "noMatch"; readonly canUpload: boolean }
    | {
        readonly kind: "loaded";
        readonly groups: readonly AlbumGroupRow[];
        readonly canUpload: boolean;
      };
  readonly query: string;
  readonly suggestions: readonly Suggestion[];
  readonly filter: {
    readonly semester:
      | { readonly kind: "unknown" }
      | {
          readonly kind: "known";
          readonly selectedIds: readonly string[];
          readonly semesters: readonly SemesterRow[];
        };
    readonly events: readonly EventFilterRow[];
    readonly grouping: "semester" | "none";
  };
};

type Messages = (typeof photosMessages)["de-DE"];

type Props = {
  state: AlbumsState;
  onQueryChange: (query: string) => void;
  onSuggestion: (suggestion: Suggestion) => void;
  onSemesterFilter: (semesterIds: readonly string[]) => void;
  onEventFilter: (eventIds: readonly string[]) => void;
  onGrouping: (grouping: "semester" | "none") => void;
  onFilterReset: () => void;
  onUpload: () => void;
  uploadPanel: UploadPanelProps;
};

/**
 * The page "Fotos": every event with photos as a card, newest first,
 * grouped by semester; a search by title that suggests semesters and
 * events to filter by; and "Fotos hochladen", the upload panel, which
 * opens with the same search and filters.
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
      listToolbar={
        <OrgListToolbar
          search={{
            label: messages.albums.search,
            shortcutLabels: messages.search.shortcut,
            placeholder: messages.albums.searchExample,
            query: props.state.query,
            onQueryChange: props.onQueryChange,
            suggestions: {
              label: messages.search.suggestions,
              items: props.state.suggestions.map((suggestion) =>
                suggestionItem(suggestion, props, messages, format),
              ),
            },
          }}
          filter={filter(props, messages)}
          result={result(props.state.list, messages)}
        />
      }
      content={content(props, messages, format)}
      overlays={<UploadPanelView {...props.uploadPanel} />}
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
          groups={[]}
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
      return undefined;
    case "loaded":
      return (
        <OrgCoverGrid
          label={messages.albums.label}
          groups={list.groups.map((group) => ({
            id: group.id,
            title: groupTitle(group, messages),
            cards: group.albums.map((album) => ({
              id: album.eventId,
              title: album.title,
              highlights: album.highlights,
              href: album.href,
              coverUrl: album.coverUrl,
              details: [
                format.date(dayOf(album.firstDay), "long"),
                messages.albums.count(album.photoCount),
              ],
            })),
          }))}
        />
      );
  }
}

// How many events the search and the filter let through; none offers
// the filter's reset.
function result(
  list: AlbumsState["list"],
  messages: Messages,
): SearchFilterResult | undefined {
  switch (list.kind) {
    case "loading":
    case "failed":
    case "empty":
      return undefined;
    case "noMatch":
      return { text: messages.albums.noMatch, isEmpty: true };
    case "loaded":
      return {
        text: messages.albums.eventCount(
          list.groups.reduce((sum, group) => sum + group.albums.length, 0),
        ),
      };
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

function groupTitle(
  group: AlbumGroupRow,
  messages: Messages,
): string | undefined {
  const heading = group.heading;
  switch (heading.kind) {
    case "semester":
      return heading.name;
    case "noSemester":
      return messages.albums.noSemester;
    case "none":
      return undefined;
  }
}

function suggestionItem(
  suggestion: Suggestion,
  props: Props,
  messages: Messages,
  format: Format,
): {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly glyph: IconGlyph;
  readonly onSelect: () => void;
} {
  const onSelect = () => props.onSuggestion(suggestion);
  switch (suggestion.kind) {
    case "semester":
      return {
        id: `semester:${suggestion.id}`,
        label: suggestion.label,
        detail: messages.filter.semester,
        glyph: glyphs.calendar,
        onSelect,
      };
    case "event":
      return {
        id: `event:${suggestion.id}`,
        label: suggestion.label,
        detail: messages.filter.eventDetail(
          format.date(dayOf(suggestion.firstDay), "long"),
        ),
        glyph: glyphs.images,
        onSelect,
      };
  }
}

function filter(props: Props, messages: Messages): SearchFilterFilter {
  return {
    label: messages.search.filter.label,
    selectAll: messages.search.filter.selectAll,
    only: messages.search.filter.only,
    sections: [
      ...semesterSection(props, messages),
      ...eventSection(props, messages),
      ...groupingSection(props, messages),
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
    tagLabels: {
      edit: messages.search.filter.tagLabels.edit,
      remove: messages.search.filter.tagLabels.remove,
    },
  };
}

function semesterSection(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  const semester = props.state.filter.semester;
  switch (semester.kind) {
    case "unknown":
      return [];
    case "known":
      return [
        {
          kind: "multi",
          id: "semester",
          title: messages.filter.semester,
          selectedIds: semester.selectedIds,
          defaultIds: semester.semesters.map((entry) => entry.id),
          options: semester.semesters.map((entry) => ({
            id: entry.id,
            label: entry.name,
          })),
          onChange: props.onSemesterFilter,
        },
      ];
  }
}

// Only events chosen from the suggestions are offered: unchecked, they
// leave the filter, which keeps every event without any.
function eventSection(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  const events = props.state.filter.events;
  switch (events.length === 0) {
    case true:
      return [];
    case false:
      return [
        {
          kind: "multi",
          id: "event",
          title: messages.filter.event,
          selectedIds: events.map((event) => event.eventId),
          defaultIds: [],
          options: events.map((event) => ({
            id: event.eventId,
            label: event.title,
          })),
          onChange: props.onEventFilter,
        },
      ];
  }
}

function groupingSection(
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  switch (props.state.filter.semester.kind) {
    case "unknown":
      return [];
    case "known":
      return [
        {
          kind: "single",
          id: "grouping",
          title: messages.filter.grouping,
          selectedId: props.state.filter.grouping,
          options: [
            {
              id: "semester",
              label: messages.filter.bySemester,
              onSelect: () => props.onGrouping("semester"),
            },
            {
              id: "none",
              label: messages.filter.ungrouped,
              onSelect: () => props.onGrouping("none"),
            },
          ],
        },
      ];
  }
}

/** The local midnight of a day in the form YYYY-MM-DD, for formatting. */
function dayOf(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}
