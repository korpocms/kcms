import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type {
  OmnisearchAnswer,
  OmnisearchFacade,
  OmnisearchRequest,
} from "../../domain/public-api/omnisearch-facade";

/**
 * The answer of the global search to a query, with the query's text, so
 * links to all results of a kind carry the query the results belong to.
 */
export type SearchedAnswer = {
  readonly text: string;
  readonly answer: OmnisearchAnswer;
};

/**
 * The global search for a query. While a changed query loads, the
 * omnibox keeps the results of the previous one.
 */
export function omnisearchQuery(
  facade: OmnisearchFacade,
  text: string,
  request: OmnisearchRequest,
) {
  return queryOptions({
    queryKey: ["omnisearch", request],
    queryFn: async (): Promise<SearchedAnswer> => ({
      text,
      answer: await facade.query(request),
    }),
    placeholderData: keepPreviousData,
  });
}
