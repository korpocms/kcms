import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { KvSaveOutcome } from "../domain/model/kv-profile";
import type { KartellverbandGateway } from "../domain/ports/kartellverband-gateway";
import type { components, operations } from "./kartellverband-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;
const MALFORMED = 1;
const TAKEN = 2;

/**
 * The KartellverbandGateway on the Kartellverband operations of the API
 * (PRD 005). A refused permission hides the section; a refused number
 * becomes its outcome; every other failure is passed on.
 */
export function createKartellverbandApiGateway(
  rpc: RpcClient,
): KartellverbandGateway {
  return {
    async profile(memberId, signal) {
      const body: Body<"v1/kartellverband.profile.get"> = { memberId };
      const result = await rpc.call<Schemas["KvProfile"]>(
        "v1/kartellverband.profile.get",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return {
          kind: "success",
          data: { kind: "visible", profile: result.data },
        };
      }
      if (result.kind === "serverError" && result.status === FORBIDDEN) {
        return { kind: "success", data: { kind: "hidden" } };
      }
      return result;
    },
    async saveProfile(memberId, kvNumber): Promise<KvSaveOutcome> {
      const body: Body<"v1/kartellverband.profile.save"> = {
        memberId,
        kvNumber,
      };
      const result = await rpc.call<Schemas["KvProfile"]>(
        "v1/kartellverband.profile.save",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      if (result.kind === "serverError" && result.code === MALFORMED) {
        return { kind: "malformed" };
      }
      if (result.kind === "serverError" && result.code === TAKEN) {
        return { kind: "taken" };
      }
      return result;
    },
  };
}
