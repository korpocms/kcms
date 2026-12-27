import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  type QueryChange,
  useQuerySearch,
} from "../../../../core/search-query/public-api/query-search";
import type { ParsedQuery } from "../../../../core/search-query/public-api/search-query";
import type {
  AlbumCard,
  AlbumList,
  AlbumRange,
  EventChoice,
  PhotosFacade,
} from "../../domain/public-api/photos-facade";
import type {
  AlbumCardRow,
  AlbumGroupRow,
  AlbumRow,
  AlbumsState,
  Suggestion,
} from "../views/albums-view";
import { matches, rangesOf, todayOf } from "./event-search";
import { startPhotoUploads } from "./photo-uploads";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";
import { type PhotosSemesters, useUploadPanel } from "./use-upload-panel";

/**
 * Where the photos lead: the address of the page "Fotos" and the address
 * of an album.
 */
export type PhotosNavigation = {
  readonly albumsHref: string;
  readonly albumHref: (eventId: string) => string;
};

/**
 * What the page "Fotos" takes from its address: the query, with the
 * action that changes it.
 */
export type PhotosAddress = {
  readonly query: string;
  readonly onQueryChange: (query: string, change: QueryChange) => void;
};

/**
 * The page "Fotos": the albums, narrowed by the query in the address,
 * whose semester: filters show as tags (ADR 049),
 * grouped by semester or not; and the upload panel, which opens with the
 * same search and filters; its uploads show in the corner of every page.
 *
 * The albums load one semester at a time, newest first, as the page
 * scrolls, and grouped, a semester without albums still shows. A search
 * by words loads them all at once, since it looks through every title.
 * For a user who may upload, every group with albums or with events that
 * have begun but have no photos starts with one card that counts them
 * and opens the upload panel with the group's semester, the search, and
 * the events without photos chosen. fotos:ja shows only albums,
 * fotos:nein each event without photos as a card of its own.
 * semestersPending says that the semesters are still loading.
 */
export function useAlbumsViewModel(
  facade: PhotosFacade,
  navigation: PhotosNavigation,
  semesters: PhotosSemesters | undefined,
  semestersPending: boolean,
  address: PhotosAddress,
) {
  const queryClient = useQueryClient();
  // The upload runs on while the user stays here or moves on; each photo
  // that arrives shows in the albums.
  const panel = useUploadPanel(facade, semesters, (target, files) =>
    startPhotoUploads(facade, target, files, () => {
      void queryClient.invalidateQueries({ queryKey: PHOTOS_QUERY_KEY });
    }),
  );
  const query = useQuerySearch<never>({
    view: "photos",
    text: address.query,
    onText: address.onQueryChange,
    filters: [
      ...(semesters === undefined
        ? []
        : [
            {
              keyword: "semester" as const,
              offers: "every" as const,
              values: semesters.list.map((semester) => ({
                id: semester.id,
                value: semester.name,
                label: semester.name,
              })),
            },
          ]),
      {
        keyword: "photos",
        offers: "every",
        values: [
          { id: "yes", value: "yes", spellings: ["ja"], label: "ja" },
          { id: "no", value: "no", spellings: ["nein"], label: "nein" },
        ],
      },
    ],
  });
  const semesterOf = (day: string) => semesters?.semesterOf(day);
  const semesterName = (day: string) =>
    semesters?.list.find((semester) => semester.id === semesterOf(day))?.name;
  const settled = searchOf(query.settled);
  const grouped = query.groupSection.selectedId !== "none";
  const paged = semesters !== undefined && settled.words.length === 0;
  const pages = semesters === undefined ? [] : pagesOf(semesters, settled);

  const pageKey = pages.map((page) => page.id);
  const semesterPages = useInfiniteQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "albums", "pages", pageKey],
    queryFn: ({ pageParam }) => facade.albums(pages[pageParam].range),
    initialPageParam: 0,
    getNextPageParam: (_last: AlbumList, loaded: readonly AlbumList[]) =>
      loaded.length < pages.length ? loaded.length : undefined,
    enabled: paged && pages.length > 0,
  });
  const everything = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "albums", "all"],
    queryFn: () => facade.albums({ from: null, to: null }),
    enabled: !paged && !semestersPending,
  });
  const loaded = paged
    ? (semesterPages.data?.pages ?? [])
    : everything.data === undefined
      ? []
      : [everything.data];
  const canUpload = loaded[0]?.canUpload === true;
  const today = todayOf(new Date());

  const semesterChoice = query.choice("semester");
  const chosenSemesters =
    semesterChoice.kind === "some" ? semesterChoice.ids : null;
  const photosChoice = query.choice("photos");
  const chosenPhotos =
    photosChoice.kind === "some" ? photosChoice.ids.filter(isAnswer) : null;
  const showsAlbums = settled.photosPass(true);
  const showsMissing = settled.photosPass(false);

  const albumRow = (album: AlbumCard): AlbumRow => ({
    kind: "album",
    eventId: album.eventId,
    title: album.title,
    firstDay: album.firstDay,
    photoCount: album.photoCount,
    href: navigation.albumHref(album.eventId),
    coverUrl: facade.photoUrl(album.coverPhotoId, "thumb", album.title, false),
    highlights: rangesOf(album.title, settled.words),
  });
  const albumsOf = (list: AlbumList): readonly AlbumRow[] =>
    showsAlbums
      ? list.albums
          .filter((album) =>
            settled.matches(album, semesterName(album.firstDay)),
          )
          .map(albumRow)
      : [];
  // An event that has not begun takes no photos yet.
  const withoutPhotosOf = (list: AlbumList): readonly EventChoice[] =>
    showsMissing
      ? list.eventsWithoutPhotos.filter(
          (event) =>
            event.firstDay <= today &&
            settled.matches(event, semesterName(event.firstDay)),
        )
      : [];
  // The upload panel with the search, the semesters, and the events
  // without photos chosen.
  const openForMissing = (
    semesterIds: readonly string[] | null,
    eventId: string | null,
  ) =>
    panel.open({
      query: query.search.query.trim(),
      semesterIds,
      photos: ["no"],
      eventId,
    });
  // The cards of a group: fotos:nein shows each event without photos;
  // otherwise its albums, led by one card with the number of its events
  // without photos, which opens the upload panel with the group's
  // semesters. An uploader keeps the card when every event has photos,
  // so no group seems to lack it, unless fotos:ja leaves those out.
  const cardsOf = (
    id: string,
    albums: readonly AlbumRow[],
    withoutPhotos: readonly EventChoice[],
    semesterIds: readonly string[] | null,
  ): readonly AlbumCardRow[] => {
    if (!showsAlbums) {
      return withoutPhotos.map((event) => ({
        kind: "missing",
        eventId: event.eventId,
        title: event.title,
        firstDay: event.firstDay,
        highlights: rangesOf(event.title, settled.words),
        onAdd: () => openForMissing(semesterIds, event.eventId),
      }));
    }
    if (
      !showsMissing ||
      (withoutPhotos.length === 0 && !(canUpload && albums.length > 0))
    ) {
      return albums;
    }
    return [
      {
        kind: "add",
        id: `add-${id}`,
        count: withoutPhotos.length,
        onAdd: () => openForMissing(semesterIds, null),
      },
      ...albums,
    ];
  };
  const groupOf = (
    id: string,
    heading: AlbumGroupRow["heading"],
    albums: readonly AlbumRow[],
    withoutPhotos: readonly EventChoice[],
    semesterIds: readonly string[] | null,
  ): AlbumGroupRow => ({
    id,
    heading,
    cards: cardsOf(id, albums, withoutPhotos, semesterIds),
  });

  const searchedGroups = (list: AlbumList): readonly AlbumGroupRow[] => {
    const albums = albumsOf(list);
    const withoutPhotos = withoutPhotosOf(list);
    if (!grouped || semesters === undefined) {
      return [
        groupOf(
          "all",
          { kind: "none" },
          albums,
          withoutPhotos,
          chosenSemesters,
        ),
      ];
    }
    const inSemester = (id: string | undefined) => ({
      albums: albums.filter((album) => semesterOf(album.firstDay) === id),
      withoutPhotos: withoutPhotos.filter(
        (event) => semesterOf(event.firstDay) === id,
      ),
    });
    return [
      ...semesters.list.map((semester) => {
        const found = inSemester(semester.id);
        return groupOf(
          semester.id,
          { kind: "semester", name: semester.name },
          found.albums,
          found.withoutPhotos,
          [semester.id],
        );
      }),
      groupOf(
        "before",
        { kind: "noSemester" },
        inSemester(undefined).albums,
        inSemester(undefined).withoutPhotos,
        null,
      ),
    ].filter((group) => group.cards.length > 0);
  };

  // One group per semester loaded, also an empty one unless fotos:nein
  // leaves out the albums; ungrouped, one
  // group whose ID changes with every page, so the scroll asks for the
  // next page while its end stays in view.
  const pagedGroups = (): readonly AlbumGroupRow[] =>
    grouped
      ? loaded
          .map((list, index) =>
            groupOf(
              pages[index].id,
              pages[index].heading,
              albumsOf(list),
              withoutPhotosOf(list),
              pages[index].id === "before" ? null : [pages[index].id],
            ),
          )
          .filter(
            (group) =>
              (showsAlbums && group.heading.kind === "semester") ||
              group.cards.length > 0,
          )
      : [
          groupOf(
            `all-${loaded.length}`,
            { kind: "none" },
            loaded.flatMap(albumsOf),
            loaded.flatMap(withoutPhotosOf),
            chosenSemesters,
          ),
        ];

  const list = ((): AlbumsState["list"] => {
    const source = paged ? semesterPages : everything;
    if (semestersPending) {
      return { kind: "loading" };
    }
    // The semester filters leave no semester.
    if (paged && pages.length === 0) {
      return { kind: "noMatch", canUpload };
    }
    if (source.isPending) {
      return { kind: "loading" };
    }
    if (source.isError && loaded.length === 0) {
      return { kind: "failed" };
    }
    const complete = !paged || !semesterPages.hasNextPage;
    const albumCount = loaded.flatMap(albumsOf).length;
    const missingCount = loaded.flatMap(withoutPhotosOf).length;
    if (complete && albumCount === 0 && missingCount === 0) {
      return settled.isEmpty
        ? { kind: "empty", canUpload }
        : { kind: "noMatch", canUpload };
    }
    return {
      kind: "loaded",
      groups: paged
        ? pagedGroups()
        : searchedGroups(everything.data ?? emptyList),
      // Without albums, the events without photos are the cards.
      count: showsAlbums ? albumCount : missingCount,
      more: !paged
        ? "none"
        : semesterPages.isFetchNextPageError
          ? "failed"
          : semesterPages.hasNextPage
            ? "loading"
            : "none",
      canUpload,
    };
  })();

  const suggestions = query.search.suggestions.map((suggestion): Suggestion => {
    const answer = suggestion.valueId;
    return suggestion.keyword === "photos" && isAnswer(answer)
      ? {
          id: suggestion.id,
          keyword: "photos",
          answer,
          onSelect: suggestion.onSelect,
        }
      : {
          id: suggestion.id,
          keyword: "semester",
          label: suggestion.label,
          onSelect: suggestion.onSelect,
        };
  });

  return {
    state: {
      list,
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
      suggestions,
      filter: {
        // Only a user who may upload sees events without photos, so only
        // they filter by them.
        sections: query.sections.filter(
          (section) => section.id !== "photos" || canUpload,
        ),
        groupSection: query.groupSection,
      },
    } satisfies AlbumsState,
    onLoadMore: () => {
      if (!semesterPages.isFetchingNextPage) {
        void semesterPages.fetchNextPage();
      }
    },
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onFilterReset: query.reset,
    onUpload: () =>
      panel.open({
        query: query.search.query.trim(),
        semesterIds: chosenSemesters,
        photos: chosenPhotos,
        eventId: null,
      }),
    uploadPanel: panel.props,
  };
}

function isAnswer(id: string): id is "yes" | "no" {
  return id === "yes" || id === "no";
}

const emptyList: AlbumList = {
  albums: [],
  eventsWithoutPhotos: [],
  canUpload: false,
};

/**
 * A semester to load, or the days before the first semester: the
 * heading of its albums and the range of their first days.
 */
type Page = {
  readonly id: string;
  readonly heading: AlbumGroupRow["heading"];
  readonly range: AlbumRange;
};

/**
 * The semesters the semester: filters let through, newest first, each
 * up to the start of the next, then the days before the first semester.
 */
export function pagesOf(
  semesters: PhotosSemesters,
  search: { readonly semesterPasses: (name: string | undefined) => boolean },
): readonly Page[] {
  const list = semesters.list;
  return [
    ...list.map(
      (semester, index): Page => ({
        id: semester.id,
        heading: { kind: "semester", name: semester.name },
        range: {
          from: semester.startsOn,
          to: list[index - 1]?.startsOn ?? null,
        },
      }),
    ),
    {
      id: "before",
      heading: { kind: "noSemester" },
      range: { from: null, to: list.at(-1)?.startsOn ?? null },
    } satisfies Page,
  ].filter((page: Page) =>
    search.semesterPasses(
      page.heading.kind === "semester" ? page.heading.name : undefined,
    ),
  );
}

/**
 * The words of a settled query for the emphasis; whether it asks for
 * nothing; whether a semester, by its name, passes its semester: filters,
 * whose values mean OR; whether an event with or without photos passes
 * its fotos: filters; and whether an album matches it: every word and
 * phrase in its title or first day, none of the excluded ones, and its
 * semester passing. A query with problems matches nothing.
 */
export function searchOf(query: ParsedQuery): {
  readonly words: readonly string[];
  readonly isEmpty: boolean;
  readonly semesterPasses: (semester: string | undefined) => boolean;
  readonly photosPass: (hasPhotos: boolean) => boolean;
  readonly matches: (
    album: { readonly title: string; readonly firstDay: string },
    semester: string | undefined,
  ) => boolean;
} {
  const group = query.groups[0];
  const words = [...(group?.words ?? []), ...(group?.phrases ?? [])].map(
    (word) => word.toLocaleLowerCase("de-DE"),
  );
  const excluded = (group?.excluded ?? []).map((word) =>
    word.toLocaleLowerCase("de-DE"),
  );
  const filters = group?.filters ?? [];
  const same = (a: string, b: string) =>
    a.localeCompare(b, "de-DE", { sensitivity: "base" }) === 0;
  const semesterPasses = (semester: string | undefined) =>
    query.problems.length === 0 &&
    filters
      .filter((filter) => filter.keyword === "semester")
      .every((filter) => {
        const hit = filter.values.some(
          (value) => semester !== undefined && same(semester, value),
        );
        return hit !== filter.negated;
      });
  const photosPass = (hasPhotos: boolean) =>
    filters
      .filter((filter) => filter.keyword === "photos")
      .every(
        (filter) =>
          filter.values.includes(hasPhotos ? "yes" : "no") !== filter.negated,
      );
  return {
    words,
    isEmpty:
      words.length === 0 && excluded.length === 0 && filters.length === 0,
    semesterPasses,
    photosPass,
    matches: (album, semester) => {
      const text = `${album.title} ${album.firstDay}`;
      return (
        matches(text, words) &&
        !excluded.some((word) => matches(text, [word])) &&
        semesterPasses(semester)
      );
    },
  };
}
