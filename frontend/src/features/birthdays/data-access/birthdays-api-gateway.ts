import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type { Birthday } from "../domain/model/birthdays";
import type { BirthdaysGateway } from "../domain/ports/birthdays-gateway";
import type { components, operations } from "./birthdays-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

/**
 * The BirthdaysGateway on the Birthdays operations of the API. Every
 * error is thrown.
 */
export function createBirthdaysApiGateway(
  rpc: LegacyRpcClient,
): BirthdaysGateway {
  return {
    async birthdays(from, to, kind): Promise<readonly Birthday[]> {
      const body: Body<"v1/birthdays.list"> = { from, to, kind };
      const list = await rpc.call<Schemas["BirthdayList"]>(
        "v1/birthdays.list",
        body,
      );
      return list.birthdays;
    },
  };
}
