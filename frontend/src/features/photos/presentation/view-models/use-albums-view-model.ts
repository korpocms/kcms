import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type {
  AlbumCard,
  PhotosFacade,
} from "../../domain/public-api/photos-facade";
import type { AlbumRow, AlbumsState } from "../views/albums-view";
import { eventsFor, matches, todayOf, wordsOf } from "./event-search";
import { handOverUploads } from "./pending-uploads";

/** Every query of the Photos feature starts with this key. */
export const PHOTOS_QUERY_KEY = ["photos"] as const;

/**
 * Where the photos lead: the address of the page "Fotos", the address of
 * an album, and the move to an album.
 */
export type PhotosNavigation = {
  readonly albumsHref: string;
  readonly albumHref: (eventId: string) => string;
  readonly openAlbum: (eventId: string) => void;
};

/**
 * The page "Fotos": the albums, filtered by the search, and the dialog
 * that asks for the event before photos are chosen, which then opens the
 * album with them.
 */
export function useAlbumsViewModel(
  facade: PhotosFacade,
  navigation: PhotosNavigation,
) {
  const [query, setQuery] = useState("");
  const [picker, setPicker] = useState<{
    readonly query: string;
    readonly selectedId: string | null;
  } | null>(null);
  const albums = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "albums"],
    queryFn: () => facade.albums(),
  });
  const choices = useQuery({
    queryKey: [...PHOTOS_QUERY_KEY, "choices"],
    queryFn: () => facade.eventChoices(),
    enabled: picker !== null,
  });

  const row = (album: AlbumCard): AlbumRow => ({
    eventId: album.eventId,
    title: album.title,
    firstDay: album.firstDay,
    photoCount: album.photoCount,
    href: navigation.albumHref(album.eventId),
    coverUrl: facade.photoUrl(album.coverPhotoId, "thumb", album.title, false),
  });

  const list = ((): AlbumsState["list"] => {
    if (albums.isPending) {
      return { kind: "loading" };
    }
    if (albums.isError) {
      return { kind: "failed" };
    }
    const { canUpload } = albums.data;
    if (albums.data.albums.length === 0) {
      return { kind: "empty", canUpload };
    }
    const words = wordsOf(query);
    const shown = albums.data.albums.filter((album) =>
      matches(`${album.title} ${album.firstDay}`, words),
    );
    return shown.length === 0
      ? { kind: "noMatch", canUpload }
      : { kind: "loaded", albums: shown.map(row), canUpload };
  })();

  const pickerState = ((): AlbumsState["picker"] => {
    if (picker === null) {
      return { kind: "closed" };
    }
    if (choices.isPending) {
      return { ...picker, kind: "open", choices: { kind: "loading" } };
    }
    if (choices.isError) {
      return { ...picker, kind: "open", choices: { kind: "failed" } };
    }
    const offered = eventsFor(choices.data, picker.query, todayOf(new Date()));
    return {
      ...picker,
      kind: "open",
      choices: { kind: "loaded", ...offered },
    };
  })();

  return {
    state: { list, query, picker: pickerState } satisfies AlbumsState,
    onQueryChange: setQuery,
    onUpload: () => setPicker({ query: "", selectedId: null }),
    onPickerQueryChange: (changed: string) =>
      setPicker((current) =>
        current === null ? null : { ...current, query: changed },
      ),
    onPickerSelect: (eventId: string) =>
      setPicker((current) =>
        current === null ? null : { ...current, selectedId: eventId },
      ),
    onPickerFiles: (files: readonly File[]) => {
      const eventId = picker?.selectedId;
      if (eventId === undefined || eventId === null || files.length === 0) {
        return;
      }
      handOverUploads(eventId, files);
      setPicker(null);
      navigation.openAlbum(eventId);
    },
    onPickerClose: () => setPicker(null),
  };
}
