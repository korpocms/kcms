import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  Album,
  AlbumList,
  AlbumRange,
  ChangeOutcome,
  EventChoice,
  PhotoSize,
  UploadOutcome,
  UploadProgress,
} from "../model/photos";

/**
 * The Photos operations of the API, which the data access layer
 * implements.
 */
export type PhotosGateway = {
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
   * Prepares the image in the browser and uploads it into the album,
   * reporting when the upload starts and the share of its bytes sent.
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
   * album, saved under the name.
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
