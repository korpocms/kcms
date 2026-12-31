import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { ServerError } from "../../../core/result/public-api/request-result";
import type {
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
/** A gateway answers for PHP, which may still be sending. */
const GATEWAY_STATUSES: ReadonlySet<number> = new Set([502, 504]);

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
  8: "unknown-list",
};

/**
 * The CircularsGateway on the Circulars operations of the API. A refusal
 * of sending becomes its reason, and a request without an answer of
 * the app an unknown outcome, as the server may have sent the circular.
 */
export function createCircularsApiGateway(rpc: RpcClient): CircularsGateway {
  return {
    compose(signal) {
      const body: Body<"v1/circulars.compose"> = {};
      return rpc.call<Schemas["CircularComposition"]>(
        "v1/circulars.compose",
        body,
        { signal },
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
        listId:
          draft.recipients.kind === "list" ? draft.recipients.listId : null,
        memberIds:
          draft.recipients.kind === "members" ? draft.recipients.memberIds : [],
      };
      const result = await rpc.uploadFiles<Schemas["CircularSendResult"]>(
        "v1/circulars.send",
        meta,
        draft.files,
        // Sent once: a repetition could mail everyone twice.
        { retries: 0, timeoutSeconds: SEND_TIMEOUT_SECONDS },
      );
      switch (result.kind) {
        case "success":
          return { kind: "sent", ...result.data };
        case "timeout":
        case "unreachable":
        case "invalidResponse":
          return { kind: "outcomeUnknown" };
        case "serverError": {
          if (GATEWAY_STATUSES.has(result.status)) {
            return { kind: "outcomeUnknown" };
          }
          const reason = refusalOf(result);
          return reason === undefined ? result : { kind: "refused", reason };
        }
        case "cancelled":
          return result;
      }
    },
  };
}

function refusalOf(error: ServerError): CircularRefusal | undefined {
  switch (error.status) {
    case TOO_LARGE:
      return "too-large";
    case UNPROCESSABLE:
      return REFUSALS[error.code ?? 0];
    default:
      return undefined;
  }
}
