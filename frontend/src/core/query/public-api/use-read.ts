import {
  skipToken,
  useInfiniteQuery,
  useQueries,
  useQuery,
  useSuspenseQuery,
} from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import type { RequestFailure } from "../../result/public-api/request-result";
import {
  type PagedRead,
  pagedQueryOptionsOf,
  queryOptionsOf,
  type Read,
  type ReadKey,
} from "../internal/read-options";
import {
  type PagedReadState,
  pagedReadStateOf,
  type ReadState,
  readStateOf,
} from "../internal/read-state";

/** What a hook without a read asks TanStack Query for: nothing. */
const NOTHING_KEY: ReadKey = ["core", "query", "nothing"];

/**
 * Loads a read and follows its data in the cache. null asks for nothing,
 * such as while no entry is selected, and gives the state idle.
 */
export function useRead<Data>(read: Read<Data> | null): ReadState<Data> {
  const query = useQuery<Data, RequestFailure, Data, ReadKey>(
    read === null
      ? { queryKey: NOTHING_KEY, queryFn: skipToken }
      : queryOptionsOf(read),
  );
  return readStateOf(query, read !== null);
}

/**
 * Loads several reads at once, however many there are, and returns their
 * states in the same order.
 */
export function useReads<Data>(
  reads: readonly Read<Data>[],
): readonly ReadState<Data>[] {
  const queries = useQueries({
    queries: reads.map((read) => queryOptionsOf<Data>(read)),
  });
  return queries.map((query) => readStateOf(query, true));
}

/**
 * The data of a read that a route loader loads before the page shows, so
 * there is no state to handle. Without the data, the page waits, and a
 * failure shows the error page of the route.
 */
export function useLoadedRead<Data>(read: Read<Data>): Data {
  const { queryKey, queryFn, staleTime, gcTime, retry } = queryOptionsOf(read);
  return useSuspenseQuery<Data, RequestFailure, Data, ReadKey>({
    queryKey,
    queryFn,
    staleTime,
    gcTime,
    retry,
  }).data;
}

/**
 * Loads the first page of a paged read and, with loadMore(), the pages
 * after it. loadMore() does nothing while a next page loads or without
 * one, and tries a failed page again. null asks for nothing.
 */
export function usePagedRead<Page, Position>(
  read: PagedRead<Page, Position> | null,
): {
  readonly state: PagedReadState<Page>;
  readonly loadMore: () => void;
} {
  const query = useInfiniteQuery<
    Page,
    RequestFailure,
    InfiniteData<Page, Position>,
    ReadKey,
    Position
  >(
    read === null
      ? {
          queryKey: NOTHING_KEY,
          queryFn: skipToken,
          initialPageParam: undefined as Position,
          getNextPageParam: () => null,
        }
      : pagedQueryOptionsOf(read),
  );
  return {
    state: pagedReadStateOf(query, read !== null),
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) {
        void query.fetchNextPage();
      }
    },
  };
}
