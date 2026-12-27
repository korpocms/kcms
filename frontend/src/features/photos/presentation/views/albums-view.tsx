import type { ReactElement, ReactNode } from "react";
import { useMessages } from "../../../../core/i18n/public-api/catalog";
import {
  type Format,
  useFormat,
} from "../../../../core/i18n/public-api/format";
import type { HighlightRange } from "../../../../design-system/atoms/highlighted-text/atom-highlighted-text.tsx";
import type { QueryMark } from "../../../../design-system/atoms/query-input/atom-query-input.tsx";
import { glyphs } from "../../../../design-system/icons/glyphs.ts";
import { AtomButton } from "../../../../design-system/atoms/button/atom-button.tsx";
import { MolNotice } from "../../../../design-system/molecules/notice/mol-notice.tsx";
import {
  type CoverGridAddCard,
  type CoverGridCard,
  OrgCoverGrid,
} from "../../../../design-system/organisms/cover-grid/org-cover-grid.tsx";
import { OrgEndlessScroll } from "../../../../design-system/organisms/endless-scroll/org-endless-scroll.tsx";
import { OrgEmptyState } from "../../../../design-system/organisms/empty-state/org-empty-state.tsx";
import {
  type FilterMenuSection,
  labelledSections,
  type SingleSectionData,
} from "../../../../design-system/organisms/filter-menu/org-filter-menu.tsx";
import type {
  SearchFilterFilter,
  SearchFilterResult,
  SearchFilterCompletion,
  SearchFilterProblem,
} from "../../../../design-system/organisms/search-filter/org-search-filter.tsx";
import { OrgListToolbar } from "../../../../design-system/organisms/list-toolbar/org-list-toolbar.tsx";
import { OrgPageHeader } from "../../../../design-system/organisms/page-header/org-page-header.tsx";
import { TemplateCollection } from "../../../../design-system/templates/collection/template-collection.tsx";
import { photosMessages } from "../messages/photos-messages";
import { type UploadPanelProps, UploadPanelView } from "./upload-panel-view";

/**
 * An album on the page "Fotos": the event's title and first day, in the
 * form YYYY-MM-DD, the parts of the title that matched the search, the
 * number of its photos, its address, and the address of its cover.
 */
export type AlbumRow = {
  readonly kind: "album";
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly highlights: readonly HighlightRange[];
  readonly photoCount: number;
  readonly href: string;
  readonly coverUrl: string;
};

/**
 * A card on the page "Fotos": an album; the one that leads a group with
 * the number of its events without photos and opens the upload panel; or,
 * filtered by fotos:nein, an event without photos, with its first day,
 * YYYY-MM-DD, and the parts of its title that matched the search, which
 * opens the upload panel with the event chosen.
 */
export type AlbumCardRow =
  | AlbumRow
  | {
      readonly kind: "add";
      readonly id: string;
      readonly count: number;
      readonly onAdd: () => void;
    }
  | {
      readonly kind: "missing";
      readonly eventId: string;
      readonly title: string;
      readonly firstDay: string;
      readonly highlights: readonly HighlightRange[];
      readonly onAdd: () => void;
    };

/**
 * The cards of one semester, which may have none, those before the
 * first, or all.
 */
export type AlbumGroupRow = {
  readonly id: string;
  readonly heading:
    | { readonly kind: "semester"; readonly name: string }
    | { readonly kind: "noSemester" }
    | { readonly kind: "none" };
  readonly cards: readonly AlbumCardRow[];
};

/**
 * What the search suggests to filter by as a tag: a semester, by its
 * name, or events with photos, yes, or without, no.
 */
export type Suggestion = {
  readonly id: string;
  readonly onSelect: () => void;
} & (
  | { readonly keyword: "semester"; readonly label: string }
  | { readonly keyword: "photos"; readonly answer: "yes" | "no" }
);

/**
 * A filter section that reads and writes the query, without its title;
 * id is its keyword, semester or photos.
 */
export type QuerySection = Omit<
  Extract<FilterMenuSection, { kind: "multi" }>,
  "title"
>;

/**
 * What the page "Fotos" shows: the albums the search and the filter let
 * through, grouped by semester or not, as far as they have loaded, none
 * at all, or none matching;
 * the search's text without its tags, its marks, the parts that do not
 * apply, its completions, and its suggestions;
 * and the filter: the semester section, unless semesters are unknown,
 * and, for a user who may upload, the photos section, which read and
 * write the query, and the grouping.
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
        /** The number of albums loaded, shown once no more are to come. */
        readonly count: number;
        /** Whether further semesters are on their way or failed to load. */
        readonly more: "none" | "loading" | "failed";
        readonly canUpload: boolean;
      };
  readonly query: string;
  readonly marks: readonly QueryMark[];
  readonly problems: readonly SearchFilterProblem[];
  readonly completions: readonly SearchFilterCompletion[];
  readonly suggestions: readonly Suggestion[];
  /** The semester and photos sections, as far as they apply. */
  readonly filter: {
    readonly sections: readonly QuerySection[];
    /** The grouping menu, as the query search builds it from gruppe:. */
    readonly groupSection: SingleSectionData;
  };
};

type Messages = (typeof photosMessages)["de-DE"];

type Props = {
  state: AlbumsState;
  onQueryChange: (query: string) => void;
  /** The user is done typing, so a filter typed last becomes a tag. */
  onQueryCommit: () => void;
  onFilterReset: () => void;
  /** Loads the next semester, when the end of the page comes near. */
  onLoadMore: () => void;
  onUpload: () => void;
  uploadPanel: UploadPanelProps;
};

/**
 * The page "Fotos": every event with photos as a card, newest first,
 * grouped by semester, loading further semesters as the page scrolls;
 * for a user who may upload, a first card in each group with the number
 * of events without photos, to add some; a search by title that suggests semesters and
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
            problems: props.state.problems,
            completions: props.state.completions,
            queryLabels: messages.search,
            suggestions: {
              label: messages.search.suggestions,
              items: props.state.suggestions.map((suggestion) =>
                suggestionItem(suggestion, messages),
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
        <>
          <OrgEndlessScroll
            sections={list.groups.map((group) => ({
              key: group.id,
              content: (
                <OrgCoverGrid
                  label={messages.albums.label}
                  groups={[
                    {
                      id: group.id,
                      title: groupTitle(group, messages),
                      cards: group.cards.map((card) =>
                        coverCard(card, messages, format),
                      ),
                      emptyText: emptyText(group, messages),
                    },
                  ]}
                />
              ),
            }))}
            onReachEnd={reachEnd(list.more, props.onLoadMore)}
          />
          {more(list.more, props.onLoadMore, messages)}
        </>
      );
  }
}

// A semester says that it has no albums; the other groups never stand
// empty.
function emptyText(
  group: AlbumGroupRow,
  messages: Messages,
): string | undefined {
  switch (group.heading.kind) {
    case "semester":
      return messages.albums.emptySemester;
    case "noSemester":
    case "none":
      return undefined;
  }
}

// The next semester is asked for only while one is still to load.
function reachEnd(
  more: "none" | "loading" | "failed",
  onLoadMore: () => void,
): (() => void) | undefined {
  switch (more) {
    case "loading":
      return onLoadMore;
    case "none":
    case "failed":
      return undefined;
  }
}

function coverCard(
  card: AlbumCardRow,
  messages: Messages,
  format: Format,
): CoverGridCard | CoverGridAddCard {
  switch (card.kind) {
    case "album":
      return {
        id: card.eventId,
        title: card.title,
        highlights: card.highlights,
        href: card.href,
        coverUrl: card.coverUrl,
        details: [
          format.date(dayOf(card.firstDay), "long"),
          messages.albums.count(card.photoCount),
        ],
      };
    case "add":
      return {
        id: card.id,
        title: messages.albums.withoutPhotos(card.count),
        addLabel: messages.albums.add,
        onPress: card.onAdd,
        details: [],
      };
    case "missing":
      return {
        id: card.eventId,
        title: card.title,
        highlights: card.highlights,
        addLabel: messages.albums.add,
        onPress: card.onAdd,
        details: [format.date(dayOf(card.firstDay), "long")],
      };
  }
}

// Placeholder cards while the next semester loads; after a failure, the
// notice with a button that tries again.
function more(
  state: "none" | "loading" | "failed",
  onLoadMore: () => void,
  messages: Messages,
): ReactNode {
  switch (state) {
    case "none":
      return undefined;
    case "loading":
      return (
        <OrgCoverGrid
          label={messages.albums.label}
          groups={[]}
          loadingLabel={messages.loading}
        />
      );
    case "failed":
      return (
        <>
          <MolNotice tone="danger" text={messages.loadFailed} />
          <AtomButton
            label={messages.albums.retry}
            appearance="secondary"
            onPress={onLoadMore}
          />
        </>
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
      return count(list.more, list.count, messages);
  }
}

// The count shows once every semester has loaded.
function count(
  more: "none" | "loading" | "failed",
  albums: number,
  messages: Messages,
): SearchFilterResult | undefined {
  switch (more) {
    case "none":
      return { text: messages.albums.eventCount(albums) };
    case "loading":
    case "failed":
      return undefined;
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

function suggestionItem(suggestion: Suggestion, messages: Messages) {
  switch (suggestion.keyword) {
    case "semester":
      return {
        id: suggestion.id,
        label: suggestion.label,
        onSelect: suggestion.onSelect,
        glyph: glyphs.calendar,
        group: messages.search.filterBy(messages.filter.semester),
      };
    case "photos":
      return {
        id: suggestion.id,
        label: answerLabel(suggestion.answer, messages),
        onSelect: suggestion.onSelect,
        glyph: glyphs.images,
        group: messages.search.filterBy(messages.filter.photos),
      };
  }
}

function answerLabel(answer: "yes" | "no", messages: Messages): string {
  switch (answer) {
    case "yes":
      return messages.filter.withPhotos;
    case "no":
      return messages.filter.withoutPhotos;
  }
}

function filter(props: Props, messages: Messages): SearchFilterFilter {
  const sections = props.state.filter.sections;
  return {
    ...messages.search.filter,
    sections: [
      ...labelledSections(
        sections.filter((section) => section.options.length > 0),
        { semester: messages.filter.semester, photos: messages.filter.photos },
        {
          yes: messages.filter.withPhotos,
          no: messages.filter.withoutPhotos,
        },
      ),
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
      return labelledSections(
        [props.state.filter.groupSection],
        { group: messages.filter.grouping },
        {
          semester: messages.filter.bySemester,
          none: messages.filter.ungrouped,
        },
      );
  }
}

/** The local midnight of a day in the form YYYY-MM-DD, for formatting. */
function dayOf(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}
