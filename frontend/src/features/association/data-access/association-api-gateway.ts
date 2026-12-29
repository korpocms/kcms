import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  AssociationSaveOutcome,
  AssociationSettings,
  AssociationSettingsProblem,
  FaviconUploadOutcome,
} from "../domain/model/association-settings";
import type { AssociationGateway } from "../domain/ports/association-gateway";
import type { components, operations } from "./association-api-types";
import { prepareFavicon } from "./favicon-preparation";

type JsonOperation = Exclude<keyof operations, "v1/association.favicon.upload">;
type Body<Operation extends JsonOperation> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const BAD_REQUEST = 400;

/** The address at which the favicon is delivered (ADR 041). */
const FAVICON_PATH = "/content/association/favicon";

const ADDRESS_POINTER = /^\/addresses\/(\d+)$/;

/**
 * The AssociationGateway on the Association operations of the API. A
 * refused value of the settings becomes a problem at its field; every
 * other error is thrown.
 */
export function createAssociationApiGateway(
  rpc: RpcClient,
): AssociationGateway {
  return {
    async name(): Promise<string | null> {
      const body: Body<"v1/association.name.get"> = {};
      const answer = await rpc.call<Schemas["AssociationName"]>(
        "v1/association.name.get",
        body,
      );
      return answer.name;
    },
    settings(): Promise<AssociationSettings> {
      const body: Body<"v1/association.settings.get"> = {};
      return rpc.call<Schemas["AssociationSettings"]>(
        "v1/association.settings.get",
        body,
      );
    },
    async saveSettings(draft): Promise<AssociationSaveOutcome> {
      const body: Body<"v1/association.settings.save"> = {
        name: draft.name === "" ? null : draft.name,
        addresses: draft.addresses,
      };
      try {
        return {
          kind: "saved",
          settings: await rpc.call<Schemas["AssociationSettings"]>(
            "v1/association.settings.save",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === BAD_REQUEST) {
          return {
            kind: "rejected",
            problems: error.errors.map((field) => problemAt(field.pointer)),
          };
        }
        throw error;
      }
    },
    async uploadFavicon(file): Promise<FaviconUploadOutcome> {
      const prepared = await prepareFavicon(file);
      if (prepared === null) {
        return { kind: "unreadable" };
      }
      const meta: Schemas["AssociationFaviconUploadMeta"] = {};
      return {
        kind: "saved",
        settings: await rpc.upload<Schemas["AssociationSettings"]>(
          "v1/association.favicon.upload",
          meta,
          prepared,
        ),
      };
    },
    removeFavicon(): Promise<AssociationSettings> {
      const body: Body<"v1/association.favicon.remove"> = {};
      return rpc.call<Schemas["AssociationSettings"]>(
        "v1/association.favicon.remove",
        body,
      );
    },
    faviconUrl(version): string {
      return `${FAVICON_PATH}?v=${encodeURIComponent(version)}`;
    },
    currentAddress(): string {
      return globalThis.location.origin;
    },
  };
}

/**
 * The refused value a JSON pointer of the request names, such as
 * /addresses/1.
 */
function problemAt(pointer: string): AssociationSettingsProblem {
  const address = ADDRESS_POINTER.exec(pointer);
  if (address !== null) {
    return { kind: "address", index: Number(address[1]) };
  }
  if (pointer === "/name") {
    return { kind: "name" };
  }
  return pointer === "/addresses"
    ? { kind: "addresses" }
    : { kind: "settings" };
}
