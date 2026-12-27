import type {
  AlbumList,
  AlbumRange,
  AlbumOutcome,
  ChangeOutcome,
  EventChoice,
  PhotoSize,
  UploadOutcome,
} from "../model/photos";

/**
 * The Photos operations of the API, which the data access layer
 * implements.
 */
export type PhotosGateway = {
  albums(range: AlbumRange): Promise<AlbumList>;
  album(eventId: string): Promise<AlbumOutcome>;
  eventChoices(): Promise<readonly EventChoice[]>;
  /**
   * Prepares the image in the browser and uploads it into the album;
   * onProgress reports the share of its bytes sent, from 0 to 1.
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
