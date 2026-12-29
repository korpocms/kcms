import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  InvalidField,
  RequestFailure,
} from "../../../core/result/public-api/request-result";
import type {
  Block,
  Field,
  NamedValue,
  Page,
  RevisionProblem,
  SeoTextField,
} from "../domain/model/pages";
import type { WebsiteGateway } from "../domain/ports/website-gateway";
import type { components, operations } from "./website-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;
const UNPROCESSABLE = 422;

/** WebsiteErrorCode in the spec. */
const UNKNOWN_PAGE = 1;
const SLUG_TAKEN = 2;
const SLUG_RESERVED = 3;
const OUTDATED_REVISION = 4;
const STILL_PUBLISHED = 5;
const IS_HOMEPAGE = 6;
const UNKNOWN_REVISION = 7;

/** A refused text for search engines or social networks. */
const SEO_FIELDS: Readonly<Record<string, SeoTextField>> = {
  "/seo/searchTitle": "searchTitle",
  "/seo/description": "description",
  "/seo/socialTitle": "socialTitle",
  "/seo/socialDescription": "socialDescription",
};

/** A refused block, and the refused value within it, if it is one. */
const BLOCK_POINTER = /^\/blocks\/(\d+)(?:\/values\/(\d+))?/;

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
        seo: draft.seo,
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
  };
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
  }
}

/** The value by the one property it has; none for a value without any. */
function receivedValue(
  value: Schemas["WebsiteFieldValue"],
): readonly NamedValue[] {
  const { name, text, number } = value;
  if (text !== undefined) {
    return [{ name, value: { kind: "text", text } }];
  }
  return number === undefined
    ? []
    : [{ name, value: { kind: "number", number } }];
}

function sentValue({ name, value }: NamedValue): Schemas["WebsiteFieldValue"] {
  switch (value.kind) {
    case "text":
      return { name, text: value.text };
    case "number":
      return value.number === null ? { name } : { name, number: value.number };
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
  const value =
    match[2] === undefined ? undefined : block.values[Number(match[2])];
  return value === undefined
    ? { kind: "block", blockId: block.id }
    : { kind: "field", blockId: block.id, field: value.name };
}
