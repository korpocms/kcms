import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import type { ReactElement } from "react";
import {
  PhotosAlbumScreen,
  PhotosAlbumsScreen,
  type PhotosNavigation,
} from "../../features/photos/presentation/entry/photos-screen";
import { queryOf, querySearch, replacesHistory } from "./query-search";
import { useSemestersPending } from "../../features/semesters/presentation/entry/use-semesters";
import { usePhotosSemesters } from "./use-photos-semesters";

const ALBUMS_HREF = "/app/fotos";

/** The address of the album of an event. */
export function photosAlbumHref(eventId: string): string {
  return `${ALBUMS_HREF}/${encodeURIComponent(eventId)}`;
}

function usePhotosNavigation(): PhotosNavigation {
  const navigate = useNavigate();
  return {
    openAlbums: () => {
      void navigate({ to: "/fotos" });
    },
    albumHref: photosAlbumHref,
  };
}

/**
 * The page "Fotos" at /app/fotos with every album the user may see, and
 * the page's query as ?q=….
 */
export function PhotosRoute(): ReactElement {
  const query = queryOf(useSearch({ strict: false }));
  const navigate = useNavigate();
  return (
    <PhotosAlbumsScreen
      navigation={usePhotosNavigation()}
      semesters={usePhotosSemesters()}
      semestersPending={useSemestersPending()}
      address={{
        query,
        onQueryChange: (changed, change) => {
          void navigate({
            to: ".",
            search: querySearch(changed),
            replace: replacesHistory(change),
          });
        },
      }}
    />
  );
}

/**
 * The album of an event at /app/fotos/<eventId>. A missing event and one
 * the user may not see show the same notice (ADR 039).
 */
export function PhotosAlbumRoute(): ReactElement {
  const { eventId } = useParams({ from: "/shell/fotos/$eventId" });
  return (
    <PhotosAlbumScreen
      eventId={eventId}
      navigation={usePhotosNavigation()}
      semesters={usePhotosSemesters()}
    />
  );
}
