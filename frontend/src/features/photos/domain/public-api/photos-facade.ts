import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createPhotosAssembly } from "../internal/assembly/photos-assembly";
import type {
  Album,
  AlbumCard,
  AlbumList,
  AlbumRange,
  ChangeOutcome,
  EventChoice,
  Photo,
  PhotoSize,
  UploadOutcome,
  UploadProgress,
} from "../model/photos";

export type {
  Album,
  AlbumCard,
  AlbumList,
  AlbumRange,
  ChangeOutcome,
  EventChoice,
  Photo,
  PhotoSize,
  UploadOutcome,
  UploadProgress,
};

/**
 * The Photos feature for the rest of the frontend: the albums of events
 * (PRD 013, ADR 048). A plain object; app/composition creates it and
 * passes it to the screens through PhotosFacadeProvider.
 */
export type PhotosFacade = {
  albums(
    range: AlbumRange,
    signal: AbortSignal,
  ): Promise<RequestResult<AlbumList>>;
  /** The album; null when it is missing or the user may not see it. */
  album(
    eventId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<Album | null>>;
  eventChoices(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly EventChoice[]>>;
  /**
   * Prepares the image in the browser, a JPEG of at most 3000 pixels
   * without metadata, and uploads it into the album, reporting when the
   * upload starts, as it may wait for its turn, and the share sent.
   */
  upload(
    eventId: string,
    file: File,
    progress: UploadProgress,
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
export function createPhotosFacade(rpc: RpcClient): PhotosFacade {
  const assembly = createPhotosAssembly(rpc);
  return {
    albums: (range, signal) => assembly.gateway().albums(range, signal),
    album: (eventId, signal) => assembly.gateway().album(eventId, signal),
    eventChoices: (signal) => assembly.gateway().eventChoices(signal),
    upload: (eventId, file, progress) =>
      assembly.gateway().upload(eventId, file, progress),
    setVisibility: (eventId, photoIds, isPublic) =>
      assembly.gateway().setVisibility(eventId, photoIds, isPublic),
    delete: (eventId, photoIds) => assembly.gateway().delete(eventId, photoIds),
    archiveUrl: (eventId, photoIds, name) =>
      assembly.gateway().archiveUrl(eventId, photoIds, name),
    photoUrl: (photoId, size, name, download) =>
      assembly.gateway().photoUrl(photoId, size, name, download),
  };
}
