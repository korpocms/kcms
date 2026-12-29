import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  InvalidField,
  RequestFailure,
} from "../../../core/result/public-api/request-result";
import type { UploadImageOutcome, WebsiteImage } from "../domain/model/images";
import type {
  Block,
  Field,
  FieldValue,
  ImageValue,
  LinkTarget,
  NamedValue,
  Page,
  RevisionProblem,
  SeoTextField,
} from "../domain/model/pages";
import type { WebsiteGateway } from "../domain/ports/website-gateway";
import { preparePageImage } from "./page-image-preparation";
import type { components, operations } from "./website-api-types";

type JsonOperation = Exclude<keyof operations, "v1/website.media.upload">;
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;
const CONTENT_TOO_LARGE = 413;
const UNPROCESSABLE = 422;

/** WebsiteErrorCode in the spec. */
const UNKNOWN_PAGE = 1;
const SLUG_TAKEN = 2;
const SLUG_RESERVED = 3;
const OUTDATED_REVISION = 4;
const STILL_PUBLISHED = 5;
const IS_HOMEPAGE = 6;
const UNKNOWN_REVISION = 7;
const UNKNOWN_IMAGE = 9;
const IMAGE_IN_USE = 10;
const UNSUPPORTED_IMAGE = 11;
const IMAGE_TOO_LARGE = 12;
const PROCESSING_UNAVAILABLE = 13;

/** A refused block, and the way to the refused value within it. */
const BLOCK_POINTER = /^\/blocks\/(\d+)(.*)$/;

/** A value, and the entry within it if it is a list, and the rest. */
const VALUE_POINTER = /^\/values\/(\d+)(?:\/list\/(\d+)(.*))?/;

/** A refused value for search engines or social networks. */
const SEO_FIELDS: Readonly<Record<string, SeoTextField | "image">> = {
  "/seo/searchTitle": "searchTitle",
  "/seo/description": "description",
  "/seo/socialTitle": "socialTitle",
  "/seo/socialDescription": "socialDescription",
  "/seo/image": "image",
};

/**
 * The WebsiteGateway on the Website operations of the API. Refused values
 * become problems at their fields, and the business errors of an
 * operation its outcomes; every other failure is passed on.
 */
export function createWebsiteApiGateway(rpc: RpcClient): WebsiteGateway {
  return {
    async pages(signal) {
      const body: Body<"v1/website.pages.list"> = {};
      const result = await rpc.call<Schemas["WebsitePageList"]>(
        "v1/website.pages.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? {
            kind: "success",
            data: result.data.pages.map((page) => ({
              ...page,
              savedAt: new Date(page.savedAt),
            })),
          }
        : result;
    },
    async page(id, signal) {
      const body: Body<"v1/website.pages.get"> = { pageId: id };
      const result = await rpc.call<Schemas["WebsitePage"]>(
        "v1/website.pages.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return { kind: "success", data: pageOf(result.data) };
      }
      return businessCode(result) === UNKNOWN_PAGE
        ? { kind: "success", data: null }
        : result;
    },
    async create(page) {
      const body: Body<"v1/website.pages.create"> = page;
      const result = await rpc.call<Schemas["WebsitePageReference"]>(
        "v1/website.pages.create",
        body,
      );
      if (result.kind === "success") {
        return { kind: "created", pageId: result.data.pageId };
      }
      if (isRejected(result)) {
        return {
          kind: "rejected",
          fields: (["title", "slug"] as const).filter((field) =>
            result.errors.some((error) => error.pointer === `/${field}`),
          ),
        };
      }
      switch (businessCode(result)) {
        case SLUG_TAKEN:
          return { kind: "slugTaken" };
        case SLUG_RESERVED:
          return { kind: "slugReserved" };
        default:
          return result;
      }
    },
    async save(draft) {
      const body: Body<"v1/website.revisions.save"> = {
        pageId: draft.pageId,
        baseRevision: draft.baseRevision,
        title: draft.title,
        blocks: draft.blocks.map((block) => ({
          ...block,
          values: block.values.map(sentValue),
        })),
        seo: { ...draft.seo, image: sentImage(draft.seo.image) },
      };
      const result = await rpc.call<Schemas["WebsiteSavedRevision"]>(
        "v1/website.revisions.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", latestRevision: result.data.latestRevision };
      }
      if (isRejected(result)) {
        return {
          kind: "rejected",
          problems: result.errors.map((error) =>
            problemAt(error, draft.blocks),
          ),
        };
      }
      switch (businessCode(result)) {
        case UNKNOWN_PAGE:
          return { kind: "unknownPage" };
        case OUTDATED_REVISION:
          return { kind: "outdated" };
        default:
          return result;
      }
    },
    async publish(pageId, revision) {
      const body: Body<"v1/website.revisions.publish"> = { pageId, revision };
      const result = await rpc.call<Schemas["WebsitePublication"]>(
        "v1/website.revisions.publish",
        body,
      );
      if (result.kind === "success") {
        return { kind: "changed", ...result.data };
      }
      return businessCode(result) === UNKNOWN_REVISION
        ? { kind: "unknownPage" }
        : result;
    },
    async unpublish(pageId) {
      const body: Body<"v1/website.revisions.unpublish"> = { pageId };
      const result = await rpc.call<Schemas["WebsitePublication"]>(
        "v1/website.revisions.unpublish",
        body,
      );
      if (result.kind === "success") {
        return { kind: "changed", ...result.data };
      }
      switch (businessCode(result)) {
        case UNKNOWN_PAGE:
          return { kind: "unknownPage" };
        case IS_HOMEPAGE:
          return { kind: "homepage" };
        default:
          return result;
      }
    },
    async delete(pageId) {
      const body: Body<"v1/website.pages.delete"> = { pageId };
      const result = await rpc.call<unknown>("v1/website.pages.delete", body);
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      switch (businessCode(result)) {
        case UNKNOWN_PAGE:
          return { kind: "unknownPage" };
        case STILL_PUBLISHED:
          return { kind: "stillPublished" };
        case IS_HOMEPAGE:
          return { kind: "homepage" };
        default:
          return result;
      }
    },
    async images(signal) {
      const body: Body<"v1/website.media.list"> = {};
      const result = await rpc.call<Schemas["WebsiteImageList"]>(
        "v1/website.media.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.images.map(imageOf) }
        : result;
    },
    async uploadImage(file) {
      const prepared = await preparePageImage(file);
      if (prepared === null) {
        return { kind: "unreadable" };
      }
      const meta: Schemas["WebsiteImageUploadMeta"] = {};
      const result = await rpc.upload<Schemas["WebsiteImage"]>(
        "v1/website.media.upload",
        meta,
        prepared,
        // Trying again could store the image twice.
        { retries: 0 },
      );
      return result.kind === "success"
        ? { kind: "uploaded", image: imageOf(result.data) }
        : uploadRefusal(result);
    },
    async deleteImage(id) {
      const body: Body<"v1/website.media.delete"> = { imageId: id };
      const result = await rpc.call<unknown>("v1/website.media.delete", body);
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      switch (businessCode(result)) {
        case UNKNOWN_IMAGE:
          return { kind: "unknownImage" };
        case IMAGE_IN_USE:
          return { kind: "inUse" };
        default:
          return result;
      }
    },
  };
}

function imageOf(image: Schemas["WebsiteImage"]): WebsiteImage {
  const { id, name, width, height } = image;
  return {
    id,
    name,
    width,
    height,
    usedBy: image.pages.map((page) => page.title),
  };
}

/** The outcome of a refused upload, or the failure when it is no refusal. */
function uploadRefusal(failure: RequestFailure): UploadImageOutcome {
  if (failure.kind === "serverError" && failure.status === CONTENT_TOO_LARGE) {
    return { kind: "tooLarge" };
  }
  switch (businessCode(failure)) {
    case UNSUPPORTED_IMAGE:
      return { kind: "unreadable" };
    case IMAGE_TOO_LARGE:
      return { kind: "tooLarge" };
    case PROCESSING_UNAVAILABLE:
      return { kind: "unavailable" };
    default:
      return failure;
  }
}

function businessCode(failure: RequestFailure): number | null {
  return failure.kind === "serverError" && failure.status === UNPROCESSABLE
    ? failure.code
    : null;
}

function isRejected(
  failure: RequestFailure,
): failure is Extract<RequestFailure, { kind: "serverError" }> {
  return failure.kind === "serverError" && failure.status === BAD_REQUEST;
}

function pageOf(page: Schemas["WebsitePage"]): Page {
  return {
    ...page,
    seo: { ...page.seo, image: receivedImage(page.seo.image) },
    blocks: page.blocks.map((block) => ({
      ...block,
      values: block.values.flatMap(receivedValue),
    })),
    blockTypes: page.blockTypes.map((type) => ({
      ...type,
      fields: type.fields.map(fieldOf),
    })),
  };
}

function fieldOf(field: Schemas["WebsiteField"]): Field {
  const { kind, name, label, isRequired } = field;
  switch (kind) {
    case "text":
    case "richText":
      return { kind, name, label, isRequired, maxLength: field.maxLength };
    case "number":
      return {
        kind,
        name,
        label,
        isRequired,
        minimum: field.minimum,
        maximum: field.maximum,
        default: field.default,
      };
    case "image":
    case "link":
      return { kind, name, label, isRequired };
    case "choice":
      return { kind, name, label, isRequired, options: field.options ?? [] };
    case "list":
      return {
        kind,
        name,
        label,
        isRequired,
        entryLabel: field.entryLabel ?? label,
        fields: (field.fields ?? []).map(fieldOf),
        minEntries: field.minEntries ?? 0,
        maxEntries: field.maxEntries ?? Number.POSITIVE_INFINITY,
      };
  }
}

/** The value by the one property it has; none for a value without any. */
function receivedValue(
  value: Schemas["WebsiteFieldValue"],
): readonly NamedValue[] {
  const received = fieldValueOf(value);
  return received === null ? [] : [{ name: value.name, value: received }];
}

function fieldValueOf(value: Schemas["WebsiteFieldValue"]): FieldValue | null {
  if (value.text !== undefined) {
    return { kind: "text", text: value.text };
  }
  if (value.number !== undefined) {
    return { kind: "number", number: value.number };
  }
  if (value.choice !== undefined) {
    return { kind: "choice", choice: value.choice };
  }
  if (value.image !== undefined) {
    return receivedImage(value.image);
  }
  if (value.link !== undefined) {
    return {
      kind: "link",
      label: value.link.label,
      target: targetOf(value.link),
    };
  }
  if (value.list !== undefined) {
    return {
      kind: "list",
      entries: value.list.map((entry, index) => ({
        id: String(index),
        values: entry.values.flatMap(receivedValue),
      })),
    };
  }
  return null;
}

function receivedImage({
  id,
  alt,
  isDecorative,
}: Schemas["WebsiteImageValue"]): ImageValue {
  return { kind: "image", imageId: id, alt, isDecorative };
}

function sentImage({
  imageId,
  alt,
  isDecorative,
}: ImageValue): Schemas["WebsiteImageValue"] {
  return { id: imageId, alt, isDecorative };
}

function targetOf(link: Schemas["WebsiteLinkValue"]): LinkTarget {
  if (link.pageId !== null) {
    return { kind: "page", pageId: link.pageId };
  }
  return link.url === null
    ? { kind: "none" }
    : { kind: "address", url: link.url };
}

function sentValue({ name, value }: NamedValue): Schemas["WebsiteFieldValue"] {
  switch (value.kind) {
    case "text":
      return { name, text: value.text };
    case "number":
      return value.number === null ? { name } : { name, number: value.number };
    case "choice":
      return { name, choice: value.choice };
    case "image":
      return { name, image: sentImage(value) };
    case "link":
      return { name, link: sentLink(value.label, value.target) };
    case "list":
      return {
        name,
        list: value.entries.map((entry) => ({
          values: entry.values.map(sentValue),
        })),
      };
  }
}

function sentLink(
  label: string,
  target: LinkTarget,
): Schemas["WebsiteLinkValue"] {
  switch (target.kind) {
    case "none":
      return { label: "", pageId: null, url: null };
    case "page":
      return { label, pageId: target.pageId, url: null };
    case "address":
      return { label, pageId: null, url: target.url.trim() };
  }
}

/**
 * The refused part a JSON pointer names. A pointer deeper into a value
 * is a problem of its field.
 */
function problemAt(
  error: InvalidField,
  blocks: readonly Block[],
): RevisionProblem {
  if (error.pointer === "/title") {
    return { kind: "title" };
  }
  const seoField = SEO_FIELDS[error.pointer];
  if (seoField !== undefined) {
    return { kind: "seo", field: seoField };
  }
  const match = BLOCK_POINTER.exec(error.pointer);
  const block = match === null ? undefined : blocks[Number(match[1])];
  if (match === null || block === undefined) {
    return { kind: "other" };
  }
  const path = pathOf(match[2] ?? "", block.values);
  return path.length === 0
    ? { kind: "block", blockId: block.id }
    : { kind: "field", blockId: block.id, path };
}

/** The names and entry IDs on the way to a refused value. */
function pathOf(
  pointer: string,
  values: readonly NamedValue[],
): readonly string[] {
  const match = VALUE_POINTER.exec(pointer);
  const named = match === null ? undefined : values[Number(match[1])];
  if (match === null || named === undefined) {
    return [];
  }
  const entry =
    named.value.kind === "list" && match[2] !== undefined
      ? named.value.entries[Number(match[2])]
      : undefined;
  return entry === undefined
    ? [named.name]
    : [named.name, entry.id, ...pathOf(match[3] ?? "", entry.values)];
}
