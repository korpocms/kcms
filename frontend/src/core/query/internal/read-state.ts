import type { RequestFailure } from "../../result/public-api/request-result";

/** Why a read has no new data. A cancelled read is never a failure. */
export type ReadFailure = Exclude<
  RequestFailure,
  { readonly kind: "cancelled" }
>;

/**
 * What a view model knows about a read: nothing was asked for, the first
 * answer is on its way, the last request failed, or there is data. While
 * isRefreshing, newer data is on its way.
 */
export type ReadState<Data> =
  | { readonly kind: "idle" }
  | { readonly kind: "loading" }
  | FailedRead<Data>
  | LoadedRead<Data>;

/**
 * The pages of a read so far, with what is after them: nothing, another
 * page, one that loads, or one that failed to load. A failed next page
 * keeps the pages loaded.
 */
export type PagedReadState<Page> =
  | Exclude<ReadState<readonly Page[]>, { readonly kind: "loaded" }>
  | (LoadedRead<readonly Page[]> & {
      readonly more: "none" | "available" | "loading" | "failed";
    });

type FailedRead<Data> = {
  readonly kind: "failed";
  readonly failure: ReadFailure;
  /** The data from before the failure, if there was any. */
  readonly previous: Data | undefined;
  readonly isRefreshing: boolean;
};

type LoadedRead<Data> = {
  readonly kind: "loaded";
  readonly data: Data;
  readonly isRefreshing: boolean;
};

/** What the mapping needs of a result of TanStack Query. */
export type QueryResult<Data> = {
  readonly status: "pending" | "error" | "success";
  readonly data: Data | undefined;
  /** A typed failure, or the Error of a bug in the read. */
  readonly error: RequestFailure | Error | null;
  readonly isFetching: boolean;
};

export type PagedQueryResult<Page> = QueryResult<{
  readonly pages: readonly Page[];
}> & {
  readonly hasNextPage: boolean;
  readonly isFetchingNextPage: boolean;
  readonly isFetchNextPageError: boolean;
};

/**
 * The state of a query. isAsked is false for a view model that asks for
 * nothing. A bug in the read is thrown, so the route shows its error page
 * instead of a failure that trying again could fix.
 */
export function readStateOf<Data>(
  query: QueryResult<Data>,
  isAsked: boolean,
): ReadState<Data> {
  const { status, data, isFetching } = query;
  if (status === "pending") {
    return { kind: isAsked ? "loading" : "idle" };
  }
  const failure = failureOf(query);
  if (failure !== null) {
    return {
      kind: "failed",
      failure,
      previous: data,
      isRefreshing: isFetching,
    };
  }
  return data === undefined
    ? { kind: "loading" }
    : { kind: "loaded", data, isRefreshing: isFetching };
}

/** The state of a paged query, like readStateOf(). */
export function pagedReadStateOf<Page>(
  query: PagedQueryResult<Page>,
  isAsked: boolean,
): PagedReadState<Page> {
  const nextPageFailed =
    query.isFetchNextPageError && failureOf(query) !== null;
  const state = readStateOf<readonly Page[]>(
    {
      status: query.status,
      data: query.data?.pages,
      error: nextPageFailed ? null : query.error,
      isFetching: query.isFetching && !query.isFetchingNextPage,
    },
    isAsked,
  );
  if (state.kind !== "loaded") {
    return state;
  }
  if (nextPageFailed) {
    return { ...state, more: "failed" };
  }
  if (query.isFetchingNextPage) {
    return { ...state, more: "loading" };
  }
  return { ...state, more: query.hasNextPage ? "available" : "none" };
}

/**
 * The failure a query ended with, if any. An Error is a bug and thrown,
 * unless the query is trying again.
 */
function failureOf(query: QueryResult<unknown>): ReadFailure | null {
  const { error, isFetching } = query;
  if (error instanceof Error) {
    if (!isFetching) {
      throw error;
    }
    return null;
  }
  return error === null || error.kind === "cancelled" ? null : error;
}
