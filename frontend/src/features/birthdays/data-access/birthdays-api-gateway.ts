import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type { Birthday } from "../domain/model/birthdays";
import type { BirthdaysGateway } from "../domain/ports/birthdays-gateway";
import type { components, operations } from "./birthdays-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

/**
 * The BirthdaysGateway on the Birthdays operations of the API.
 */
export function createBirthdaysApiGateway(rpc: RpcClient): BirthdaysGateway {
  return {
    async birthdays(
      from,
      to,
      kind,
      signal,
    ): Promise<RequestResult<readonly Birthday[]>> {
      const body: Body<"v1/birthdays.list"> = { from, to, kind };
      const result = await rpc.call<Schemas["BirthdayList"]>(
        "v1/birthdays.list",
        body,
        { signal },
      );
      return result.kind === "success"
        ? { kind: "success", data: result.data.birthdays }
        : result;
    },
  };
}
