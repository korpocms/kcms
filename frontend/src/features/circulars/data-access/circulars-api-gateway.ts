import { ApiProblem } from "../../../core/network/public-api/api-problem";
import type { LegacyRpcClient } from "../../../core/network/public-api/legacy-clients";
import type {
  CircularComposition,
  CircularRefusal,
  CircularSendOutcome,
} from "../domain/model/circulars";
import type { CircularsGateway } from "../domain/ports/circulars-gateway";
import type { components, operations } from "./circulars-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;
const TOO_LARGE = 413;

/** Sending waits for the mail server once per batch of recipients. */
const SEND_TIMEOUT_SECONDS = 120;

/** The refusals by CircularsErrorCode (ADR 032). */
const REFUSALS: Readonly<Partial<Record<number, CircularRefusal>>> = {
  1: "draft-invalid",
  2: "mail-not-configured",
  3: "no-recipients",
  4: "too-many-files",
  5: "files-too-large",
  6: "file-refused",
  7: "sender-address-missing",
};

/**
 * The CircularsGateway on the Circulars operations of the API. A refusal
 * of sending becomes its reason; every other error is thrown.
 */
export function createCircularsApiGateway(
  rpc: LegacyRpcClient,
): CircularsGateway {
  return {
    compose(): Promise<CircularComposition> {
      const body: Body<"v1/circulars.compose"> = {};
      return rpc.call<Schemas["CircularComposition"]>(
        "v1/circulars.compose",
        body,
      );
    },
    async send(draft): Promise<CircularSendOutcome> {
      const meta: Body<"v1/circulars.send"> = {
        subject: draft.subject,
        body: draft.body,
        statusIds:
          draft.recipients.kind === "statuses"
            ? draft.recipients.statusIds
            : [],
        memberIds:
          draft.recipients.kind === "members" ? draft.recipients.memberIds : [],
      };
      try {
        const result = await rpc.uploadFiles<Schemas["CircularSendResult"]>(
          "v1/circulars.send",
          meta,
          draft.files,
          // Sent once: a repetition could mail everyone twice.
          { retries: 0, timeoutSeconds: SEND_TIMEOUT_SECONDS },
        );
        return { kind: "sent", ...result };
      } catch (error) {
        if (error instanceof ApiProblem && error.status === TOO_LARGE) {
          return { kind: "refused", reason: "too-large" };
        }
        if (error instanceof ApiProblem && error.status === UNPROCESSABLE) {
          const reason = REFUSALS[error.code ?? 0];
          if (reason !== undefined) {
            return { kind: "refused", reason };
          }
        }
        throw error;
      }
    },
  };
}
