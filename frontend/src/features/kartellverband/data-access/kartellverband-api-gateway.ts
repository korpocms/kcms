import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  KvProfileOutcome,
  KvSaveOutcome,
} from "../domain/model/kv-profile";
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
 * becomes its outcome; every other error is thrown.
 */
export function createKartellverbandApiGateway(
  rpc: LegacyRpcClient,
): KartellverbandGateway {
  return {
    async profile(memberId): Promise<KvProfileOutcome> {
      const body: Body<"v1/kartellverband.profile.get"> = { memberId };
      try {
        return {
          kind: "visible",
          profile: await rpc.call<Schemas["KvProfile"]>(
            "v1/kartellverband.profile.get",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === FORBIDDEN) {
          return { kind: "hidden" };
        }
        throw error;
      }
    },
    async saveProfile(memberId, kvNumber): Promise<KvSaveOutcome> {
      const body: Body<"v1/kartellverband.profile.save"> = {
        memberId,
        kvNumber,
      };
      try {
        return {
          kind: "saved",
          profile: await rpc.call<Schemas["KvProfile"]>(
            "v1/kartellverband.profile.save",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.code === MALFORMED) {
          return { kind: "malformed" };
        }
        if (error instanceof ApiProblem && error.code === TAKEN) {
          return { kind: "taken" };
        }
        throw error;
      }
    },
  };
}
