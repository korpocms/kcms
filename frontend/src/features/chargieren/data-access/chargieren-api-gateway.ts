import { RequestPriority } from "../../../core/network/public-api/request-options";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type {
  ChargierenDate,
  Choices,
  DateList,
  DeleteOutcome,
  ParticipationOutcome,
  ParticipationRefusal,
  SaveOutcome,
  SaveRefusal,
  Visits,
} from "../domain/model/chargieren";
import type { ChargierenGateway } from "../domain/ports/chargieren-gateway";
import type { components, operations } from "./chargieren-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
/** ChargierenErrorCode UnknownDate of the Chargieren API spec. */
const UNKNOWN_DATE = 1;

/** The ChargierenErrorCode of saving, by code. */
const SAVE_REFUSALS: ReadonlyMap<number, SaveRefusal> = new Map([
  [UNKNOWN_DATE, "unknown-date"],
  [2, "name-missing"],
  [3, "unknown-host"],
]);

/** The ChargierenErrorCode of changing who takes part, by code. */
const PARTICIPATION_REFUSALS: ReadonlyMap<number, ParticipationRefusal> =
  new Map([
    [UNKNOWN_DATE, "unknown-date"],
    [4, "no-member"],
    [5, "unknown-member"],
    [6, "date-cancelled"],
  ]);

/** Sent once: a repetition could create the Chargiertermin twice. */
const ONCE = { retries: 0 };

/**
 * The ChargierenGateway on the Chargieren operations of the API (PRD
 * 016). The refusals of changes get their kinds; every other failure is
 * passed on.
 */
export function createChargierenApiGateway(rpc: RpcClient): ChargierenGateway {
  const changeParticipants = async <
    Operation extends
      | "v1/chargieren.signUp"
      | "v1/chargieren.signOff"
      | "v1/chargieren.addParticipants"
      | "v1/chargieren.removeParticipant",
  >(
    operation: Operation,
    body: Body<Operation>,
  ): Promise<ParticipationOutcome> => {
    const result = await rpc.call<Schemas["ChargierenDate"]>(operation, body);
    if (result.kind === "success") {
      return { kind: "changed", date: result.data };
    }
    const refusal = PARTICIPATION_REFUSALS.get(businessCode(result));
    return refusal === undefined ? result : { kind: refusal };
  };
  return {
    list(range, signal): Promise<RequestResult<DateList>> {
      const body: Body<"v1/chargieren.list"> = range;
      return rpc.call<Schemas["ChargierenDateList"]>(
        "v1/chargieren.list",
        body,
        { signal, priority: RequestPriority.Background },
      );
    },
    async date(slug, signal): Promise<RequestResult<ChargierenDate | null>> {
      const body: Body<"v1/chargieren.get"> = { slug };
      const result = await rpc.call<Schemas["ChargierenDate"]>(
        "v1/chargieren.get",
        body,
        { signal },
      );
      return result.kind !== "success" && businessCode(result) === UNKNOWN_DATE
        ? { kind: "success", data: null }
        : result;
    },
    async save(id, date): Promise<SaveOutcome> {
      const body: Body<"v1/chargieren.save"> = { id, ...date };
      const result = await rpc.call<Schemas["ChargierenDate"]>(
        "v1/chargieren.save",
        body,
        ONCE,
      );
      if (result.kind === "success") {
        return { kind: "saved", date: result.data };
      }
      const refusal = SAVE_REFUSALS.get(businessCode(result));
      return refusal === undefined ? result : { kind: refusal };
    },
    async delete(id): Promise<DeleteOutcome> {
      const body: Body<"v1/chargieren.delete"> = { id };
      const result = await rpc.call<Schemas["ChargierenDone"]>(
        "v1/chargieren.delete",
        body,
      );
      if (result.kind === "success") {
        return { kind: "deleted" };
      }
      return businessCode(result) === UNKNOWN_DATE
        ? { kind: "unknown-date" }
        : result;
    },
    choices(signal): Promise<RequestResult<Choices>> {
      const body: Body<"v1/chargieren.choices"> = {};
      return rpc.call<Schemas["ChargierenChoices"]>(
        "v1/chargieren.choices",
        body,
        { signal },
      );
    },
    visits(hostId, signal): Promise<RequestResult<Visits>> {
      const body: Body<"v1/chargieren.visits"> = { hostId };
      return rpc.call<Schemas["ChargierenVisits"]>(
        "v1/chargieren.visits",
        body,
        { signal },
      );
    },
    signUp: (id) => changeParticipants("v1/chargieren.signUp", { id }),
    signOff: (id) => changeParticipants("v1/chargieren.signOff", { id }),
    addParticipants: (id, memberIds) =>
      changeParticipants("v1/chargieren.addParticipants", { id, memberIds }),
    removeParticipant: (id, memberId) =>
      changeParticipants("v1/chargieren.removeParticipant", { id, memberId }),
  };
}

/** The ChargierenErrorCode of a refusal, or 0 for any other failure. */
function businessCode(failure: RequestFailure): number {
  return failure.kind === "serverError" && failure.status === UNPROCESSABLE
    ? (failure.code ?? 0)
    : 0;
}
