import type { ReactNode } from "react";
import { useAlbumViewModel } from "../view-models/use-album-view-model";
import {
  type PhotosAddress,
  type PhotosNavigation,
  useAlbumsViewModel,
} from "../view-models/use-albums-view-model";
import type { PhotosSemesters } from "../view-models/use-upload-panel";
import { AlbumView } from "../views/album-view";
import { AlbumsView } from "../views/albums-view";
import { usePhotosFacade } from "./photos-facade-context";

export type { PhotosNavigation, PhotosSemesters };

/**
 * The page "Fotos" with every album the user may see (PRD 013), loaded
 * semester by semester. Without semesters the albums load at once and the
 * upload panel has no semester filter; semestersPending says that they
 * are still loading.
 */
export function PhotosAlbumsScreen(props: {
  navigation: PhotosNavigation;
  semesters?: PhotosSemesters;
  semestersPending?: boolean;
  address: PhotosAddress;
}): ReactNode {
  const viewModel = useAlbumsViewModel(
    usePhotosFacade(),
    props.navigation,
    props.semesters,
    props.semestersPending === true,
    props.address,
  );
  return <AlbumsView {...viewModel} />;
}

/**
 * The album of an event, which starts fresh for every event. Without
 * semesters the upload panel has no semester filter.
 */
export function PhotosAlbumScreen(props: {
  eventId: string;
  navigation: PhotosNavigation;
  semesters?: PhotosSemesters;
}): ReactNode {
  return <Album key={props.eventId} {...props} />;
}

function Album(props: {
  eventId: string;
  navigation: PhotosNavigation;
  semesters?: PhotosSemesters;
}): ReactNode {
  const viewModel = useAlbumViewModel(
    usePhotosFacade(),
    props.eventId,
    props.semesters,
  );
  return <AlbumView {...viewModel} albumsHref={props.navigation.albumsHref} />;
}
