import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestFailure } from "../../../core/result/public-api/request-result";
import type { NavigationEntry, NavigationProblem } from "../domain/model/site";
import type { SiteGateway } from "../domain/ports/site-gateway";
import type { components, operations } from "./website-api-types";

type JsonOperation = Exclude<keyof operations, "v1/website.media.upload">;
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

/** WebsiteErrorCode in the spec. */
const UNKNOWN_PAGE = 1;
const SLUG_TAKEN = 2;
const SLUG_RESERVED = 3;
const NOT_PUBLISHED = 8;

const ENTRY_POINTER = /^\/entries\/(\d+)(\/label)?/;

/**
 * The SiteGateway on the Website operations of the API. Refused values
 * become problems at their fields, and the business errors of an
 * operation its outcomes; every other failure is passed on.
 */
export function createSiteApiGateway(rpc: RpcClient): SiteGateway {
  return {
    async navigation(signal) {
      const body: Body<"v1/website.navigation.get"> = {};
      const result = await rpc.call<Schemas["WebsiteNavigation"]>(
        "v1/website.navigation.get",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.entries.map(entryOf) }
        : result;
    },
    async saveNavigation(entries) {
      const body: Body<"v1/website.navigation.save"> = {
        entries: entries.map(sentEntry),
      };
      const result = await rpc.call<unknown>(
        "v1/website.navigation.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved" };
      }
      const pointers = refusedPointers(result);
      if (pointers !== null) {
        return { kind: "rejected", problems: pointers.flatMap(problemAt) };
      }
      return businessCode(result) === UNKNOWN_PAGE
        ? { kind: "unknownPage" }
        : result;
    },
    async settings(signal) {
      const body: Body<"v1/website.settings.get"> = {};
      return rpc.call<Schemas["WebsiteSettings"]>(
        "v1/website.settings.get",
        body,
        { signal },
      );
    },
    async saveSettings(settings) {
      const body: Body<"v1/website.settings.save"> = settings;
      const result = await rpc.call<unknown>("v1/website.settings.save", body);
      if (result.kind === "success") {
        return { kind: "saved" };
      }
      const pointers = refusedPointers(result);
      if (pointers !== null) {
        return {
          kind: "rejected",
          fields: [
            ...(pointers.includes("/homepageId") ? ["homepage" as const] : []),
            ...(pointers.includes("/contactEmail")
              ? ["contactEmail" as const]
              : []),
          ],
        };
      }
      switch (businessCode(result)) {
        case UNKNOWN_PAGE:
        case NOT_PUBLISHED:
          return { kind: "homepageNotPublished" };
        default:
          return result;
      }
    },
    async changeSlug(pageId, slug) {
      const body: Body<"v1/website.pages.changeSlug"> = { pageId, slug };
      const result = await rpc.call<unknown>(
        "v1/website.pages.changeSlug",
        body,
      );
      if (result.kind === "success") {
        return { kind: "changed" };
      }
      if (refusedPointers(result)?.includes("/slug") === true) {
        return { kind: "slugInvalid" };
      }
      switch (businessCode(result)) {
        case UNKNOWN_PAGE:
          return { kind: "unknownPage" };
        case SLUG_TAKEN:
          return { kind: "slugTaken" };
        case SLUG_RESERVED:
          return { kind: "slugReserved" };
        default:
          return result;
      }
    },
  };
}

function businessCode(failure: RequestFailure): number | null {
  return failure.kind === "serverError" && failure.status === 422
    ? failure.code
    : null;
}

/** The pointers of the refused values, or null for any other failure. */
function refusedPointers(failure: RequestFailure): readonly string[] | null {
  return failure.kind === "serverError" && failure.status === 400
    ? failure.errors.map((error) => error.pointer)
    : null;
}

function problemAt(pointer: string): readonly NavigationProblem[] {
  const match = ENTRY_POINTER.exec(pointer);
  return match === null
    ? []
    : [
        {
          index: Number(match[1]),
          field: match[2] === undefined ? "target" : "label",
        },
      ];
}

function entryOf(entry: Schemas["WebsiteNavigationEntry"]): NavigationEntry {
  return {
    label: entry.label,
    target:
      entry.pageId === null
        ? { kind: "external", url: entry.url ?? "" }
        : { kind: "page", pageId: entry.pageId },
  };
}

function sentEntry(entry: NavigationEntry): Schemas["WebsiteNavigationEntry"] {
  const { label, target } = entry;
  switch (target.kind) {
    case "page":
      return { label, pageId: target.pageId, url: null };
    case "external":
      return { label, pageId: null, url: target.url };
  }
}
