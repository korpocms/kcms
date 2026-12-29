import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { LeibburschSaveOutcome } from "../domain/model/bierfamilie";
import type { BierfamilieGateway } from "../domain/ports/bierfamilie-gateway";
import type { components, operations } from "./bierfamilie-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const FORBIDDEN = 403;
const UNKNOWN_MEMBER = 1;
const SELF_AS_LEIBBURSCH = 2;
const MISSING_SINCE = 3;

/**
 * The BierfamilieGateway on the Bierfamilie operations of the API. A
 * refused permission hides the section; a refused Leibbursch becomes its
 * outcome; every other failure is passed on.
 */
export function createBierfamilieApiGateway(
  rpc: RpcClient,
): BierfamilieGateway {
  return {
    async profile(memberId, signal) {
      const body: Body<"v1/bierfamilie.profile.get"> = { memberId };
      const result = await rpc.call<Schemas["BierfamilieProfile"]>(
        "v1/bierfamilie.profile.get",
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
      const result = await rpc.call<Schemas["BierfamilieProfile"]>(
        "v1/bierfamilie.leibbursch.set",
        body,
      );
      if (result.kind === "success") {
        return { kind: "saved", profile: result.data };
      }
      if (result.kind === "serverError") {
        switch (result.code) {
          case UNKNOWN_MEMBER:
            return { kind: "unknown-member" };
          case SELF_AS_LEIBBURSCH:
            return { kind: "self-as-leibbursch" };
          case MISSING_SINCE:
            return { kind: "missing-since" };
        }
      }
      return result;
    },
    async choices(signal) {
      const body: Body<"v1/bierfamilie.choices.list"> = {};
      const result = await rpc.call<Schemas["LeibburschChoiceList"]>(
        "v1/bierfamilie.choices.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.members }
        : result;
    },
    async links(from, to, signal) {
      const body: Body<"v1/bierfamilie.links.list"> = { from, to };
      const result = await rpc.call<Schemas["LinkList"]>(
        "v1/bierfamilie.links.list",
        body,
        { signal },
      );
      if (result.kind === "success") {
        return { kind: "success", data: result.data.links };
      }
      if (result.kind === "serverError" && result.status === FORBIDDEN) {
        return { kind: "success", data: [] };
      }
      return result;
    },
    async tasks(signal) {
      const body: Body<"v1/bierfamilie.tasks.list"> = {};
      const result = await rpc.call<Schemas["BierfamilieTaskList"]>(
        "v1/bierfamilie.tasks.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.tasks }
        : result;
    },
  };
}
