import type { ReactNode } from "react";
import { useAlbumViewModel } from "../view-models/use-album-view-model";
import {
  type PhotosNavigation,
  useAlbumsViewModel,
} from "../view-models/use-albums-view-model";
import { AlbumView } from "../views/album-view";
import { AlbumsView } from "../views/albums-view";
import { usePhotosFacade } from "./photos-facade-context";

export type { PhotosNavigation };

/**
 * The page "Fotos" with every album the user may see (PRD 013).
 */
export function PhotosAlbumsScreen(props: {
  navigation: PhotosNavigation;
}): ReactNode {
  const viewModel = useAlbumsViewModel(usePhotosFacade(), props.navigation);
  return <AlbumsView {...viewModel} />;
}

/**
 * The album of an event, which starts fresh for every event.
 */
export function PhotosAlbumScreen(props: {
  eventId: string;
  navigation: PhotosNavigation;
}): ReactNode {
  return <Album key={props.eventId} {...props} />;
}

function Album(props: {
  eventId: string;
  navigation: PhotosNavigation;
}): ReactNode {
  const viewModel = useAlbumViewModel(usePhotosFacade(), props.eventId);
  return <AlbumView {...viewModel} albumsHref={props.navigation.albumsHref} />;
}
