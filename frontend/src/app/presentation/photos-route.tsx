import { useNavigate, useParams } from "@tanstack/react-router";
import type { ReactElement } from "react";
import {
  PhotosAlbumScreen,
  PhotosAlbumsScreen,
  type PhotosNavigation,
} from "../../features/photos/presentation/entry/photos-screen";
import { usePhotosSemesters } from "./use-photos-semesters";

const ALBUMS_HREF = "/app/fotos";

function usePhotosNavigation(): PhotosNavigation {
  const navigate = useNavigate();
  return {
    albumsHref: ALBUMS_HREF,
    albumHref: (eventId) => `${ALBUMS_HREF}/${encodeURIComponent(eventId)}`,
    openAlbum: (eventId) => {
      void navigate({ to: "/fotos/$eventId", params: { eventId } });
    },
  };
}

/**
 * The page "Fotos" at /app/fotos with every album the user may see.
 */
export function PhotosRoute(): ReactElement {
  return (
    <PhotosAlbumsScreen
      navigation={usePhotosNavigation()}
      semesters={usePhotosSemesters()}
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
