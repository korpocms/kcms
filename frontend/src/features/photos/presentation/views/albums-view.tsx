import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  completionItems,
  problemNotes,
  type SearchCompletion,
  type SearchProblem,
} from "../../../../core/i18n/public-api/search-labels";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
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
import { type UploadPanelProps, UploadPanelView } from "./upload-panel-view";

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

/**
 * What the search suggests: a semester, or an event with its first day,
 * each to filter by as a tag.
 */
export type Suggestion = {
  readonly id: string;
  readonly label: string;
  readonly onSelect: () => void;
  readonly about:
    | { readonly kind: "semester" }
    | { readonly kind: "event"; readonly firstDay: string };
};

/** The keywords the photos filter by. */
export type PhotosKeyword = "semester" | "event";

/**
 * A filter section that reads and writes the query, without its title;
 * id is its keyword.
 */
export type QuerySection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title" | "id"
> & { readonly id: PhotosKeyword };

/**
 * What the page "Fotos" shows: the albums the search and the filter let
 * through, grouped by semester or not, none at all, or none matching;
 * the search's text without its tags, its marks, the parts that do not
 * apply, its completions, and its suggestions;
 * and the filter: the semester and event sections, which read and write
 * the query, and the grouping.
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
  readonly marks: readonly QueryMark[];
  readonly problems: readonly SearchProblem[];
  readonly completions: readonly SearchCompletion[];
  readonly suggestions: readonly Suggestion[];
  /** The semester section, unless semesters are unknown, and the events'. */
  readonly filter: {
    readonly sections: readonly QuerySection[];
    readonly grouping: "semester" | "none";
  };
};

type Messages = (typeof photosMessages)["de-DE"];

type Props = {
  state: AlbumsState;
  onQueryChange: (query: string) => void;
  /** The user is done typing, so a filter typed last becomes a tag. */
  onQueryCommit: () => void;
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
            marks: props.state.marks,
            onQueryChange: props.onQueryChange,
            onCommit: props.onQueryCommit,
            // The global search offers no albums, so no link leads there.
            problems: problemNotes(props.state.problems, messages.search),
            suggestions: {
              label: messages.search.suggestions,
              items: [
                ...completionItems(props.state.completions, messages.search),
                ...props.state.suggestions.map((suggestion) =>
                  suggestionItem(suggestion, messages, format),
                ),
              ],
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
  messages: Messages,
  format: Format,
): {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  readonly glyph: IconGlyph;
  readonly group: string;
  readonly onSelect: () => void;
} {
  const about = suggestion.about;
  const entry = {
    id: suggestion.id,
    label: suggestion.label,
    onSelect: suggestion.onSelect,
  };
  switch (about.kind) {
    case "semester":
      return {
        ...entry,
        glyph: glyphs.calendar,
        group: messages.search.filterBy(messages.filter.semester),
      };
    case "event":
      return {
        ...entry,
        detail: format.date(dayOf(about.firstDay), "long"),
        glyph: glyphs.images,
        group: messages.search.filterBy(messages.filter.event),
      };
  }
}

function sectionTitle(keyword: PhotosKeyword, messages: Messages): string {
  switch (keyword) {
    case "semester":
      return messages.filter.semester;
    case "event":
      return messages.filter.event;
  }
}

function filter(props: Props, messages: Messages): SearchFilterFilter {
  const sections = props.state.filter.sections;
  return {
    ...messages.search.filter,
    sections: [
      ...sections
        .filter((section) => section.options.length > 0)
        .map((section) => ({
          ...section,
          title: sectionTitle(section.id, messages),
        })),
      ...groupingSection(
        sections.some((section) => section.id === "semester"),
        props,
        messages,
      ),
    ],
    reset: { label: messages.search.reset, onReset: props.onFilterReset },
  };
}

// Grouping by semester needs the semesters.
function groupingSection(
  hasSemesters: boolean,
  props: Props,
  messages: Messages,
): readonly FilterMenuSection[] {
  switch (hasSemesters) {
    case false:
      return [];
    case true:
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
