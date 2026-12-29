import { defineRead } from "../../../../core/query/public-api/read";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  OmnisearchAnswer,
  OmnisearchFacade,
  OmnisearchRequest,
} from "../../domain/public-api/omnisearch-facade";

/**
 * The answer of the global search to a query, with the query's text, so
 * links to all results of a kind carry the query the results belong to,
 * and its request, which tells them from those of a query still loading.
 */
export type SearchedAnswer = {
  readonly text: string;
  readonly request: OmnisearchRequest;
  readonly answer: OmnisearchAnswer;
};

/**
 * The global search for a query. While a changed query loads, the
 * omnibox keeps the results of the previous one.
 */
export function omnisearchRead(
  facade: OmnisearchFacade,
  text: string,
  request: OmnisearchRequest,
) {
  return defineRead({
    key: ["omnisearch", request],
    run: async (signal): Promise<RequestResult<SearchedAnswer>> => {
      const result = await facade.query(request, signal);
      return result.kind === "success"
        ? { kind: "success", data: { text, request, answer: result.data } }
        : result;
    },
    keepsPrevious: true,
  });
}
