import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import type {
  OmnisearchAnswer,
  OmnisearchResult,
} from "../domain/model/omnisearch";
import type { OmnisearchGateway } from "../domain/ports/omnisearch-gateway";
import type { components, operations } from "./omnisearch-api-types";

type Body<Operation extends keyof operations> =
  operations[Operation]["requestBody"]["content"]["application/json"];
type Schemas = components["schemas"];

const UNPROCESSABLE = 422;

/** OmnisearchErrorCode 1: a filter that a requested kind does not know. */
const UNKNOWN_FILTER = 1;

/**
 * The OmnisearchGateway on the Omnisearch operation of the API. An
 * unknown filter becomes its answer; every other failure is passed on.
 */
export function createOmnisearchApiGateway(rpc: RpcClient): OmnisearchGateway {
  return {
    async query(request, signal): Promise<RequestResult<OmnisearchAnswer>> {
      const body: Body<"v1/omnisearch.query"> = request;
      const result = await rpc.call<Schemas["OmnisearchAnswer"]>(
        "v1/omnisearch.query",
        body,
        { signal },
      );
      if (result.kind === "success") {
        const answer = result.data;
        return {
          kind: "success",
          data: {
            kind: "found",
            best: answer.best === null ? null : resultOf(answer.best),
            kinds: answer.kinds.map((kind) => ({
              ...kind,
              results: kind.results.map(resultOf),
            })),
            related: answer.related.map(resultOf),
          },
        };
      }
      return result.kind === "serverError" &&
        result.status === UNPROCESSABLE &&
        result.code === UNKNOWN_FILTER
        ? { kind: "success", data: { kind: "unknown-filter" } }
        : result;
    },
  };
}

function resultOf(result: Schemas["OmnisearchResult"]): OmnisearchResult {
  return {
    ...result,
    details: result.details.map((detail) => ({
      ...detail,
      highlights: rangesOf(detail.highlights),
    })),
    highlights: rangesOf(result.highlights),
  };
}

function rangesOf(
  ranges: Schemas["OmnisearchHighlights"],
): readonly (readonly [number, number])[] {
  return ranges.map(([start = 0, end = 0]) => [start, end] as const);
}
