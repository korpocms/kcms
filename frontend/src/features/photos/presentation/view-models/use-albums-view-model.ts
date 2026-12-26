import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AlbumCard,
  PhotosFacade,
} from "../../domain/public-api/photos-facade";
import type {
  AlbumGroupRow,
  AlbumRow,
  AlbumsState,
  EventFilterRow,
  Suggestion,
} from "../views/albums-view";
import { eventsFor, matches, rangesOf, todayOf, wordsOf } from "./event-search";
import { handOverUploads } from "./pending-uploads";
import { PHOTOS_QUERY_KEY } from "./photos-query-key";
import { type PhotosSemesters, useUploadPanel } from "./use-upload-panel";

/**
 * Where the photos lead: the address of the page "Fotos", the address of
 * an album, and the move to an album.
 */
export type PhotosNavigation = {
  readonly albumsHref: string;
  readonly albumHref: (eventId: string) => string;
  readonly openAlbum: (eventId: string) => void;
};

/** How many semesters and events the search suggests at most. */
const SUGGESTED_SEMESTERS = 3;
const SUGGESTED_EVENTS = 5;

/**
 * The page "Fotos": the albums, narrowed by the search, the semesters,
 * and the events chosen from the suggestions, grouped by semester or
 * not; and the upload panel, which opens with the same search and
 * filters, and then opens the album with the photos.
 */
export function useAlbumsViewModel(
  facade: PhotosFacade,
  navigation: PhotosNavigation,
  semesters: PhotosSemesters | undefined,
) {
  const [query, setQuery] = useState("");
  // null keeps every semester.
  const [semesterIds, setSemesterIds] = useState<readonly string[] | null>(
    null,
  );
  const [events, setEvents] = useState<readonly EventFilterRow[]>([]);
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
    enabled: canUpload && query.trim() !== "",
  });
  const panel = useUploadPanel(facade, semesters, (eventId, files) => {
    handOverUploads(eventId, files);
    navigation.openAlbum(eventId);
  });

  // Every semester filters nothing, so it is kept as null.
  const everySemesterOrIds = (ids: readonly string[]) =>
    ids.length >= (semesters?.list.length ?? 0) ? null : ids;
  const semesterOf = (day: string) => semesters?.semesterOf(day);
  const inSemesters = (day: string) =>
    semesterIds === null || semesterIds.includes(semesterOf(day) ?? "");
  const inEvents = (eventId: string) =>
    events.length === 0 || events.some((event) => event.eventId === eventId);
  const knownEvents = () => choices.data ?? albums.data?.albums ?? [];

  const row = (album: AlbumCard): AlbumRow => ({
    eventId: album.eventId,
    title: album.title,
    firstDay: album.firstDay,
    photoCount: album.photoCount,
    href: navigation.albumHref(album.eventId),
    coverUrl: facade.photoUrl(album.coverPhotoId, "thumb", album.title, false),
    highlights: rangesOf(album.title, wordsOf(query)),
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
    const words = wordsOf(query);
    const shown = albums.data.albums.filter(
      (album) =>
        matches(`${album.title} ${album.firstDay}`, words) &&
        inSemesters(album.firstDay) &&
        inEvents(album.eventId),
    );
    return shown.length === 0
      ? { kind: "noMatch", canUpload }
      : { kind: "loaded", groups: groupsOf(shown), canUpload };
  })();

  const suggestions = ((): readonly Suggestion[] => {
    if (wordsOf(query).length === 0) {
      return [];
    }
    const words = wordsOf(query);
    const semesterSuggestions = (semesters?.list ?? [])
      .filter(
        (semester) =>
          matches(semester.name, words) &&
          !(semesterIds ?? []).includes(semester.id),
      )
      .slice(0, SUGGESTED_SEMESTERS)
      .map(
        (semester): Suggestion => ({
          kind: "semester",
          id: semester.id,
          label: semester.name,
        }),
      );
    const eventSuggestions = eventsFor(
      knownEvents(),
      query,
      todayOf(new Date()),
    )
      .events.filter(
        (event) => !events.some((chosen) => chosen.eventId === event.eventId),
      )
      .slice(0, SUGGESTED_EVENTS)
      .map(
        (event): Suggestion => ({
          kind: "event",
          id: event.eventId,
          label: event.title,
          firstDay: event.firstDay,
        }),
      );
    return [...semesterSuggestions, ...eventSuggestions];
  })();

  return {
    state: {
      list,
      query,
      suggestions,
      filter: {
        semester:
          semesters === undefined
            ? { kind: "unknown" }
            : {
                kind: "known",
                selectedIds:
                  semesterIds ?? semesters.list.map((entry) => entry.id),
                semesters: semesters.list,
              },
        events,
        grouping,
      },
    } satisfies AlbumsState,
    onQueryChange: setQuery,
    onSuggestion: (suggestion: Suggestion) => {
      switch (suggestion.kind) {
        case "semester":
          setSemesterIds((current) =>
            everySemesterOrIds([...(current ?? []), suggestion.id]),
          );
          break;
        case "event":
          setEvents((current) => [
            ...current,
            { eventId: suggestion.id, title: suggestion.label },
          ]);
          break;
      }
      setQuery("");
    },
    onSemesterFilter: (ids: readonly string[]) =>
      setSemesterIds(everySemesterOrIds(ids)),
    onEventFilter: (ids: readonly string[]) =>
      setEvents((current) =>
        current.filter((event) => ids.includes(event.eventId)),
      ),
    onGrouping: setGrouping,
    onFilterReset: () => {
      setSemesterIds(null);
      setEvents([]);
      setGrouping("semester");
    },
    onUpload: () =>
      panel.open({
        query,
        semesterIds,
        eventId: events.length === 1 ? (events[0]?.eventId ?? null) : null,
      }),
    uploadPanel: panel.props,
  };
}
