import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
import { createPhotosAssembly } from "../internal/assembly/photos-assembly";
import type {
  Album,
  AlbumCard,
  AlbumList,
  AlbumRange,
  AlbumOutcome,
  ChangeOutcome,
  EventChoice,
  Photo,
  PhotoSize,
  UploadOutcome,
} from "../model/photos";

export type {
  Album,
  AlbumCard,
  AlbumList,
  AlbumRange,
  AlbumOutcome,
  ChangeOutcome,
  EventChoice,
  Photo,
  PhotoSize,
  UploadOutcome,
};

/**
 * The Photos feature for the rest of the frontend: the albums of events
 * (PRD 013, ADR 048). A plain object; app/composition creates it and
 * passes it to the screens through PhotosFacadeProvider.
 */
export type PhotosFacade = {
  albums(range: AlbumRange): Promise<AlbumList>;
  album(eventId: string): Promise<AlbumOutcome>;
  eventChoices(): Promise<readonly EventChoice[]>;
  /**
   * Prepares the image in the browser, a JPEG of at most 3000 pixels
   * without metadata, and uploads it into the album; onProgress reports
   * the share sent, from 0 to 1.
   */
  upload(
    eventId: string,
    file: File,
    onProgress: (fraction: number) => void,
  ): Promise<UploadOutcome>;
  setVisibility(
    eventId: string,
    photoIds: readonly string[],
    isPublic: boolean,
  ): Promise<ChangeOutcome>;
  delete(eventId: string, photoIds: readonly string[]): Promise<ChangeOutcome>;
  /**
   * The address of a ZIP archive with the originals of photos of the
   * album, at most MAX_ARCHIVE, saved under the name.
   */
  archiveUrl(
    eventId: string,
    photoIds: readonly string[],
    name: string,
  ): string;
  /** The address of the photo in the size; download asks for a download. */
  photoUrl(
    photoId: string,
    size: PhotoSize,
    name: string,
    download: boolean,
  ): string;
};

/** The most photos one archive holds (ADR 048). */
export const MAX_ARCHIVE = 150;

/**
 * Creates the facade on the API client of the installation.
 */
export function createPhotosFacade(rpc: LegacyRpcClient): PhotosFacade {
  const assembly = createPhotosAssembly(rpc);
  return {
    albums: (range) => assembly.gateway().albums(range),
    album: (eventId) => assembly.gateway().album(eventId),
    eventChoices: () => assembly.gateway().eventChoices(),
    upload: (eventId, file, onProgress) =>
      assembly.gateway().upload(eventId, file, onProgress),
    setVisibility: (eventId, photoIds, isPublic) =>
      assembly.gateway().setVisibility(eventId, photoIds, isPublic),
    delete: (eventId, photoIds) => assembly.gateway().delete(eventId, photoIds),
    archiveUrl: (eventId, photoIds, name) =>
      assembly.gateway().archiveUrl(eventId, photoIds, name),
    photoUrl: (photoId, size, name, download) =>
      assembly.gateway().photoUrl(photoId, size, name, download),
  };
}
