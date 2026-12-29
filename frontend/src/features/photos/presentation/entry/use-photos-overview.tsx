import type { ReactElement } from "react";
import { latestData } from "../../../../core/query/public-api/read";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import { useRead } from "../../../../core/query/public-api/use-read";
import { todayOf } from "../view-models/event-search";
import { startPhotoUploads } from "../view-models/photo-uploads";
import { PHOTOS_QUERY_KEY } from "../view-models/photos-query-key";
import { allAlbumsRead } from "../view-models/use-albums-view-model";
import {
  type PhotosSemesters,
  useUploadPanel,
} from "../view-models/use-upload-panel";
import { EmbeddedUploadPanelView } from "../views/upload-panel-view";
import { usePhotosFacade } from "./photos-facade-context";

/**
 * The newest album, with its number of photos and the thumbnail addresses
 * of up to three of them.
 */
export type NewestAlbum = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
  readonly previewUrls: readonly string[];
};

/**
 * The photos for the start page: the newest album the user may see; the
 * number of events that have begun but have no photos, which only a user
 * who may upload gets from the server, otherwise 0; and the upload panel
 * of the page "Fotos", which openUploadForMissing opens with the events
 * without photos chosen. Place uploadPanel on the page. Enable it only
 * for users who may see photos: disabled, it never calls the API.
 */
export function usePhotosOverview(
  enabled: boolean,
  semesters: PhotosSemesters | undefined,
): {
  readonly newest: NewestAlbum | undefined;
  readonly missingCount: number;
  readonly openUploadForMissing: () => void;
  readonly uploadPanel: ReactElement;
} {
  const facade = usePhotosFacade();
  const cache = useReadCache();
  const panel = useUploadPanel(facade, semesters, (target, files) =>
    startPhotoUploads(facade, target, files, () => {
      void cache.invalidate(PHOTOS_QUERY_KEY);
    }),
  );
  // The same read as the ungrouped page "Fotos", so both share it.
  const list = latestData(useRead(enabled ? allAlbumsRead(facade) : null));
  const today = todayOf(new Date());
  const album = list?.albums[0];
  return {
    newest:
      album === undefined
        ? undefined
        : {
            eventId: album.eventId,
            title: album.title,
            firstDay: album.firstDay,
            photoCount: album.photoCount,
            previewUrls: album.previewPhotoIds.map((id) =>
              facade.photoUrl(id, "thumb", album.title, false),
            ),
          },
    // An event that has not begun takes no photos yet.
    missingCount: (list?.eventsWithoutPhotos ?? []).filter(
      (event) => event.firstDay <= today,
    ).length,
    openUploadForMissing: () =>
      panel.open({
        query: "",
        semesterIds: null,
        photos: ["no"],
        eventId: null,
      }),
    uploadPanel: <EmbeddedUploadPanelView {...panel.props} />,
  };
}
