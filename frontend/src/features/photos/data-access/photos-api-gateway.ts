import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  AlbumList,
  AlbumOutcome,
  ChangeOutcome,
  EventChoice,
  UploadOutcome,
} from "../domain/model/photos";
import type { PhotosGateway } from "../domain/ports/photos-gateway";
import { jpegName, preparePhoto } from "./photo-preparation";
import type { components, operations } from "./photos-api-types";

type JsonOperation = Exclude<keyof operations, "v1/photos.upload">;
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const CONTENT_TOO_LARGE = 413;
const UNPROCESSABLE = 422;

const UNKNOWN_EVENT = 1;
const UNKNOWN_PHOTO = 2;
const UNSUPPORTED_IMAGE = 3;
const IMAGE_TOO_LARGE = 4;
const PROCESSING_UNAVAILABLE = 5;

/** The address below which the photos are delivered (ADR 048). */
const CONTENT_PATH = "/content/photos";

/** Sent once: a repetition could store the photo twice. */
const ONCE = { retries: 0 };

/**
 * The PhotosGateway on the Photos operations of the API. Business errors
 * and an image too large for the host become a refused outcome; every
 * other error is thrown.
 */
export function createPhotosApiGateway(rpc: LegacyRpcClient): PhotosGateway {
  return {
    async albums(range): Promise<AlbumList> {
      const body: Body<"v1/photos.albums.list"> = range;
      return await rpc.call<Schemas["PhotosAlbumList"]>(
        "v1/photos.albums.list",
        body,
      );
    },
    async album(eventId): Promise<AlbumOutcome> {
      const body: Body<"v1/photos.album.get"> = { eventId };
      try {
        return {
          kind: "album",
          album: await rpc.call<Schemas["PhotosAlbum"]>(
            "v1/photos.album.get",
            body,
          ),
        };
      } catch (error) {
        if (isRefusal(error, UNKNOWN_EVENT)) {
          return { kind: "missing" };
        }
        throw error;
      }
    },
    async eventChoices(): Promise<readonly EventChoice[]> {
      const body: Body<"v1/photos.eventChoices.list"> = {};
      const list = await rpc.call<Schemas["PhotosEventList"]>(
        "v1/photos.eventChoices.list",
        body,
      );
      return list.events;
    },
    async upload(eventId, file, onProgress): Promise<UploadOutcome> {
      const prepared = await preparePhoto(file);
      if (prepared === null) {
        return { kind: "unreadable" };
      }
      const meta: Schemas["PhotosUploadMeta"] = {
        eventId,
        takenAt: prepared.takenAt,
      };
      try {
        return {
          kind: "uploaded",
          photo: await rpc.upload<Schemas["PhotosPhoto"]>(
            "v1/photos.upload",
            meta,
            prepared.file,
            {
              ...ONCE,
              onProgress: (sent, total) =>
                onProgress(total === 0 ? 1 : sent / total),
            },
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === CONTENT_TOO_LARGE) {
          return { kind: "tooLarge" };
        }
        if (isRefusal(error, UNKNOWN_EVENT)) {
          return { kind: "unknownEvent" };
        }
        if (isRefusal(error, UNSUPPORTED_IMAGE)) {
          return { kind: "unsupported" };
        }
        if (isRefusal(error, IMAGE_TOO_LARGE)) {
          return { kind: "tooLarge" };
        }
        if (isRefusal(error, PROCESSING_UNAVAILABLE)) {
          return { kind: "unavailable" };
        }
        throw error;
      }
    },
    async setVisibility(eventId, photoIds, isPublic): Promise<ChangeOutcome> {
      const body: Body<"v1/photos.visibility.set"> = {
        eventId,
        photoIds: [...photoIds],
        isPublic,
      };
      return await change(() =>
        rpc.call<Schemas["PhotosAlbum"]>("v1/photos.visibility.set", body),
      );
    },
    async delete(eventId, photoIds): Promise<ChangeOutcome> {
      const body: Body<"v1/photos.delete"> = {
        eventId,
        photoIds: [...photoIds],
      };
      return await change(() =>
        rpc.call<Schemas["PhotosAlbum"]>("v1/photos.delete", body),
      );
    },
    archiveUrl(eventId, photoIds, name): string {
      const file = `${name.replace(/[\\/]/g, "_") || "Fotos"}.zip`;
      return `${CONTENT_PATH}/album/${encodeURIComponent(eventId)}/${encodeURIComponent(file)}?photos=${photoIds.map(encodeURIComponent).join(",")}`;
    },
    photoUrl(photoId, size, name, download): string {
      const address = `${CONTENT_PATH}/${encodeURIComponent(photoId)}/${size}/${encodeURIComponent(jpegName(name))}`;
      return download ? `${address}?download` : address;
    },
  };
}

async function change(
  call: () => Promise<Schemas["PhotosAlbum"]>,
): Promise<ChangeOutcome> {
  try {
    return { kind: "changed", album: await call() };
  } catch (error) {
    if (isRefusal(error, UNKNOWN_EVENT)) {
      return { kind: "unknownEvent" };
    }
    if (isRefusal(error, UNKNOWN_PHOTO)) {
      return { kind: "unknownPhoto" };
    }
    throw error;
  }
}

function isRefusal(error: unknown, code: number): boolean {
  return (
    error instanceof ApiProblem &&
    error.status === UNPROCESSABLE &&
    error.code === code
  );
}
