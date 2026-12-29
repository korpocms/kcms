import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * An event with photos: its first day in the instance's time zone, in the
 * form YYYY-MM-DD, how many photos it has, and up to three of the first
 * ones taken, in order.
 */
export type AlbumCard = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
  readonly previewPhotoIds: readonly string[];
};

/**
 * The albums the user may see, newest first; the events without photos,
 * newest first, only for a user who may upload; and whether they may.
 */
export type AlbumList = {
  readonly albums: readonly AlbumCard[];
  readonly eventsWithoutPhotos: readonly EventChoice[];
  readonly canUpload: boolean;
};

/**
 * The first days of the events to list, YYYY-MM-DD: from from on and
 * before to; null leaves that side open.
 */
export type AlbumRange = {
  readonly from: string | null;
  readonly to: string | null;
};

/**
 * A photo of an album. Times are RFC 3339 in UTC; takenAt is null when it
 * is not known. width and height are those of the stored original. isOwn
 * says whether the user uploaded it.
 */
export type Photo = {
  readonly id: string;
  readonly isPublic: boolean;
  readonly takenAt: string | null;
  readonly uploadedAt: string;
  readonly uploadedBy: string;
  readonly originalName: string;
  readonly width: number;
  readonly height: number;
  readonly isOwn: boolean;
  readonly canDelete: boolean;
};

/** The album of an event, with what the user may do with it. */
export type Album = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photos: readonly Photo[];
  readonly canUpload: boolean;
  readonly canChangeVisibility: boolean;
  readonly uploadLimit: number;
};

/** An event to upload photos into. */
export type EventChoice = {
  readonly eventId: string;
  readonly title: string;
  readonly firstDay: string;
  readonly photoCount: number;
};

/**
 * What an upload reports on its way: that it started, as it may wait for
 * its turn before, and then the share of its bytes sent, from 0 to 1.
 */
export type UploadProgress = {
  readonly onStart: () => void;
  readonly onProgress: (fraction: number) => void;
};

/**
 * How an upload ended: uploaded, refused because the event is gone, the
 * browser could not read the file, the server does not take the image, it
 * is too large for the server or the host, or the server cannot process
 * images, or failed.
 */
export type UploadOutcome =
  | { readonly kind: "uploaded"; readonly photo: Photo }
  | { readonly kind: "unknownEvent" }
  | { readonly kind: "unreadable" }
  | { readonly kind: "unsupported" }
  | { readonly kind: "tooLarge" }
  | { readonly kind: "unavailable" }
  | RequestFailure;

/**
 * How changing or deleting photos ended: changed, with the album as it
 * is now, refused because the event or a photo is gone, or failed.
 */
export type ChangeOutcome =
  | { readonly kind: "changed"; readonly album: Album }
  | { readonly kind: "unknownEvent" }
  | { readonly kind: "unknownPhoto" }
  | RequestFailure;

/** The sizes in which a photo is delivered. */
export type PhotoSize = "thumb" | "large" | "original";
