import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  BierfamilieProfileOutcome,
  BierfamilieTask,
  LeibburschChoice,
  LeibLink,
  LeibburschSaveOutcome,
} from "../domain/model/bierfamilie";
import type { BierfamilieGateway } from "../domain/ports/bierfamilie-gateway";
import type { components, operations } from "./bierfamilie-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;
const UNKNOWN_MEMBER = 1;
const SELF_AS_LEIBBURSCH = 2;
const MISSING_SINCE = 3;
const LEIBFUX_AS_LEIBBURSCH = 4;

/**
 * The BierfamilieGateway on the Bierfamilie operations of the API. A
 * refused permission hides the section; a refused Leibbursch becomes its
 * outcome; every other error is thrown.
 */
export function createBierfamilieApiGateway(
  rpc: RpcClient,
): BierfamilieGateway {
  return {
    async profile(memberId): Promise<BierfamilieProfileOutcome> {
      const body: Body<"v1/bierfamilie.profile.get"> = { memberId };
      try {
        return {
          kind: "visible",
          profile: await rpc.call<Schemas["BierfamilieProfile"]>(
            "v1/bierfamilie.profile.get",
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
    async setLeibbursch(
      memberId,
      leibburschId,
      since,
    ): Promise<LeibburschSaveOutcome> {
      const body: Body<"v1/bierfamilie.leibbursch.set"> = {
        memberId,
        leibburschId,
        since,
      };
      try {
        return {
          kind: "saved",
          profile: await rpc.call<Schemas["BierfamilieProfile"]>(
            "v1/bierfamilie.leibbursch.set",
            body,
          ),
        };
      } catch (error) {
        if (error instanceof ApiProblem && error.code === UNKNOWN_MEMBER) {
          return { kind: "unknown-member" };
        }
        if (error instanceof ApiProblem && error.code === SELF_AS_LEIBBURSCH) {
          return { kind: "self-as-leibbursch" };
        }
        if (error instanceof ApiProblem && error.code === MISSING_SINCE) {
          return { kind: "missing-since" };
        }
        if (
          error instanceof ApiProblem &&
          error.code === LEIBFUX_AS_LEIBBURSCH
        ) {
          return { kind: "leibfux-as-leibbursch" };
        }
        throw error;
      }
    },
    async choices(): Promise<readonly LeibburschChoice[]> {
      const body: Body<"v1/bierfamilie.choices.list"> = {};
      const list = await rpc.call<Schemas["LeibburschChoiceList"]>(
        "v1/bierfamilie.choices.list",
        body,
      );
      return list.members;
    },
    async links(from, to): Promise<readonly LeibLink[]> {
      const body: Body<"v1/bierfamilie.links.list"> = { from, to };
      try {
        const list = await rpc.call<Schemas["LinkList"]>(
          "v1/bierfamilie.links.list",
          body,
        );
        return list.links;
      } catch (error) {
        if (error instanceof ApiProblem && error.status === FORBIDDEN) {
          return [];
        }
        throw error;
      }
    },
    async tasks(): Promise<readonly BierfamilieTask[]> {
      const body: Body<"v1/bierfamilie.tasks.list"> = {};
      const list = await rpc.call<Schemas["BierfamilieTaskList"]>(
        "v1/bierfamilie.tasks.list",
        body,
      );
      return list.tasks;
    },
  };
}
