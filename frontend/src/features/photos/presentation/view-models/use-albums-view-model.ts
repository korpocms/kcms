import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  type QueryChange,
  type QueryFilterValue,
  useQuerySearch,
} from "../../../../core/search-query/public-api/query-search";
import type {
  FilterKeyword,
  ParsedQuery,
} from "../../../../core/search-query/public-api/search-query";
import type {
  AlbumCard,
  PhotosFacade,
} from "../../domain/public-api/photos-facade";
import type {
  AlbumGroupRow,
  AlbumRow,
  AlbumsState,
  PhotosKeyword,
  Suggestion,
} from "../views/albums-view";
import { matches, rangesOf } from "./event-search";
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
 * whose semester: and veranstaltung: filters show as tags (ADR 049),
 * grouped by semester or not; and the upload panel, which opens with the
 * same search and filters; its uploads show in the corner of every page.
 */
export function useAlbumsViewModel(
  facade: PhotosFacade,
  navigation: PhotosNavigation,
  semesters: PhotosSemesters | undefined,
  address: PhotosAddress,
) {
  const [grouping, setGrouping] = useState<"semester" | "none">("semester");
  const albums = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "albums"],
    queryFn: () => facade.albums(),
  });
  const canUpload = albums.data?.canUpload === true;
  // Only those who may upload may list events without photos.
  const choices = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "choices"],
    queryFn: () => facade.eventChoices(),
    enabled: canUpload && address.query.trim() !== "",
  });
  const queryClient = useQueryClient();
  // The upload runs on while the user stays here or moves on; each photo
  // that arrives shows in the albums.
  const panel = useUploadPanel(facade, semesters, (target, files) =>
    startPhotoUploads(facade, target, files, () => {
      void queryClient.invalidateQueries({ queryKey: PHOTOS_QUERY_KEY });
    }),
  );
  const knownEvents = choices.data ?? albums.data?.albums ?? [];
  const events = eventValues(knownEvents);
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
      { keyword: "event", offers: "chosen", values: events },
    ],
  });
  const semesterOf = (day: string) => semesters?.semesterOf(day);
  const semesterName = (day: string) =>
    semesters?.list.find((semester) => semester.id === semesterOf(day))?.name;
  const settled = searchOf(query.settled);

  const row = (album: AlbumCard): AlbumRow => ({
    eventId: album.eventId,
    title: album.title,
    firstDay: album.firstDay,
    photoCount: album.photoCount,
    href: navigation.albumHref(album.eventId),
    coverUrl: facade.photoUrl(album.coverPhotoId, "thumb", album.title, false),
    highlights: rangesOf(album.title, settled.words),
  });

  const groupsOf = (shown: readonly AlbumCard[]): readonly AlbumGroupRow[] => {
    if (grouping === "none" || semesters === undefined) {
      return [{ id: "all", heading: { kind: "none" }, albums: shown.map(row) }];
    }
    const bySemester = semesters.list.map(
      (semester): AlbumGroupRow => ({
        id: semester.id,
        heading: { kind: "semester", name: semester.name },
        albums: shown
          .filter((album) => semesterOf(album.firstDay) === semester.id)
          .map(row),
      }),
    );
    const before: AlbumGroupRow = {
      id: "before",
      heading: { kind: "noSemester" },
      albums: shown
        .filter((album) => semesterOf(album.firstDay) === undefined)
        .map(row),
    };
    return [...bySemester, before].filter((group) => group.albums.length > 0);
  };

  const list = ((): AlbumsState["list"] => {
    if (albums.isPending) {
      return { kind: "loading" };
    }
    if (albums.isError) {
      return { kind: "failed" };
    }
    if (albums.data.albums.length === 0) {
      return { kind: "empty", canUpload };
    }
    const shown = albums.data.albums.filter((album) =>
      settled.matches(album, semesterName(album.firstDay)),
    );
    return shown.length === 0
      ? { kind: "noMatch", canUpload }
      : { kind: "loaded", groups: groupsOf(shown), canUpload };
  })();

  const suggestions = query.search.suggestions.map(
    (suggestion): Suggestion => ({
      id: suggestion.id,
      label: suggestion.label,
      onSelect: suggestion.onSelect,
      about:
        suggestion.keyword === "event"
          ? {
              kind: "event",
              firstDay:
                knownEvents.find((event) => event.title === suggestion.label)
                  ?.firstDay ?? "",
            }
          : { kind: "semester" },
    }),
  );

  const semesterChoice = query.choice("semester");
  const eventChoice = query.choice("event");
  // One chosen title preselects its event, or searches for it when
  // several events have it.
  const chosenTitle =
    eventChoice.kind === "some" && eventChoice.ids.length === 1
      ? events.find((value) => value.id === eventChoice.ids[0])?.value
      : undefined;
  const chosenEvent = knownEvents.filter(
    (event) => event.title === chosenTitle,
  );

  return {
    state: {
      list,
      query: query.search.query,
      marks: query.search.marks,
      problems: query.search.problems,
      completions: query.search.completions,
      suggestions,
      filter: {
        sections: query.sections.map((section) => ({
          ...section,
          id: photosKeyword(section.id),
        })),
        grouping,
      },
    } satisfies AlbumsState,
    onQueryChange: query.search.onQueryChange,
    onQueryCommit: query.search.onCommit,
    onGrouping: setGrouping,
    onFilterReset: () => {
      setGrouping("semester");
      query.reset();
    },
    onUpload: () =>
      panel.open({
        query:
          chosenEvent.length > 1
            ? `${query.search.query} ${chosenTitle ?? ""}`.trim()
            : query.search.query.trim(),
        semesterIds: semesterChoice.kind === "some" ? semesterChoice.ids : null,
        eventId:
          chosenEvent.length === 1 ? (chosenEvent[0]?.eventId ?? null) : null,
      }),
    uploadPanel: panel.props,
  };
}

/** The photos filter only by semester: and veranstaltung:. */
function photosKeyword(keyword: FilterKeyword): PhotosKeyword {
  return keyword === "semester" ? "semester" : "event";
}

/**
 * One value per event title, newest first, which veranstaltung: matches
 * by title, so every event of that title shows. It also matches the
 * first day, so a search such as "weihnacht 2021" suggests it.
 */
function eventValues(
  events: readonly { readonly title: string; readonly firstDay: string }[],
): readonly QueryFilterValue[] {
  const seen = new Set<string>();
  return events.flatMap((event) => {
    const key = event.title.toLocaleLowerCase("de-DE");
    if (seen.has(key)) {
      return [];
    }
    seen.add(key);
    return [
      {
        id: key,
        value: event.title,
        label: event.title,
        matches: event.firstDay,
      },
    ];
  });
}

/**
 * The words of a settled query for the emphasis, and whether an album
 * matches it: every word and phrase in its title or first day, none of
 * the excluded ones, and each semester: and veranstaltung: filter, whose
 * values mean OR, by its semester's name and its title. A query with
 * problems matches nothing.
 */
function searchOf(query: ParsedQuery): {
  readonly words: readonly string[];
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
  const same = (a: string, b: string) =>
    a.localeCompare(b, "de-DE", { sensitivity: "base" }) === 0;
  return {
    words,
    matches: (album, semester) => {
      const text = `${album.title} ${album.firstDay}`;
      return (
        query.problems.length === 0 &&
        matches(text, words) &&
        !excluded.some((word) => matches(text, [word])) &&
        (group?.filters ?? []).every((filter) => {
          const of = filter.keyword === "event" ? album.title : semester;
          const hit = filter.values.some(
            (value) => of !== undefined && same(of, value),
          );
          return hit !== filter.negated;
        })
      );
    },
  };
}
