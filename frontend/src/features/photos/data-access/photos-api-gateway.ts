import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type { ChangeOutcome, UploadOutcome } from "../domain/model/photos";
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
 * other failure is passed on.
 */
export function createPhotosApiGateway(rpc: RpcClient): PhotosGateway {
  return {
    albums(range, signal) {
      const body: Body<"v1/photos.albums.list"> = range;
      return rpc.call<Schemas["PhotosAlbumList"]>(
        "v1/photos.albums.list",
        body,
        { signal },
      );
    },
    async album(eventId, signal) {
      const body: Body<"v1/photos.album.get"> = { eventId };
      const result = await rpc.call<Schemas["PhotosAlbum"]>(
        "v1/photos.album.get",
        body,
        { signal },
      );
      return isRefusal(result, UNKNOWN_EVENT)
        ? { kind: "success", data: null }
        : result;
    },
    async eventChoices(signal) {
      const body: Body<"v1/photos.eventChoices.list"> = {};
      const result = await rpc.call<Schemas["PhotosEventList"]>(
        "v1/photos.eventChoices.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.events }
        : result;
    },
    async upload(eventId, file, progress): Promise<UploadOutcome> {
      const prepared = await preparePhoto(file);
      if (prepared === null) {
        return { kind: "unreadable" };
      }
      const meta: Schemas["PhotosUploadMeta"] = {
        eventId,
        takenAt: prepared.takenAt,
      };
      const result = await rpc.upload<Schemas["PhotosPhoto"]>(
        "v1/photos.upload",
        meta,
        prepared.file,
        {
          ...ONCE,
          onStart: progress.onStart,
          onProgress: (sent, total) =>
            progress.onProgress(total === 0 ? 1 : sent / total),
        },
      );
      return result.kind === "success"
        ? { kind: "uploaded", photo: result.data }
        : uploadRefusal(result);
    },
    async setVisibility(eventId, photoIds, isPublic): Promise<ChangeOutcome> {
      const body: Body<"v1/photos.visibility.set"> = {
        eventId,
        photoIds: [...photoIds],
        isPublic,
      };
      return changeOutcome(
        await rpc.call<Schemas["PhotosAlbum"]>(
          "v1/photos.visibility.set",
          body,
        ),
      );
    },
    async delete(eventId, photoIds): Promise<ChangeOutcome> {
      const body: Body<"v1/photos.delete"> = {
        eventId,
        photoIds: [...photoIds],
      };
      return changeOutcome(
        await rpc.call<Schemas["PhotosAlbum"]>("v1/photos.delete", body),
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

/** The outcome of a refused upload, or the failure when it is no refusal. */
function uploadRefusal(failure: RequestFailure): UploadOutcome {
  if (failure.kind !== "serverError") {
    return failure;
  }
  if (failure.status === CONTENT_TOO_LARGE) {
    return { kind: "tooLarge" };
  }
  if (failure.status !== UNPROCESSABLE) {
    return failure;
  }
  switch (failure.code) {
    case UNKNOWN_EVENT:
      return { kind: "unknownEvent" };
    case UNSUPPORTED_IMAGE:
      return { kind: "unsupported" };
    case IMAGE_TOO_LARGE:
      return { kind: "tooLarge" };
    case PROCESSING_UNAVAILABLE:
      return { kind: "unavailable" };
    default:
      return failure;
  }
}

function changeOutcome(
  result: RequestResult<Schemas["PhotosAlbum"]>,
): ChangeOutcome {
  if (result.kind === "success") {
    return { kind: "changed", album: result.data };
  }
  if (isRefusal(result, UNKNOWN_EVENT)) {
    return { kind: "unknownEvent" };
  }
  if (isRefusal(result, UNKNOWN_PHOTO)) {
    return { kind: "unknownPhoto" };
  }
  return result;
}

function isRefusal(result: RequestResult<unknown>, code: number): boolean {
  return (
    result.kind === "serverError" &&
    result.status === UNPROCESSABLE &&
    result.code === code
  );
}
