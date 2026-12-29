import { keepPreviousData } from "@tanstack/react-query";
import type {
  RequestFailure,
  RequestResult,
} from "../../result/public-api/request-result";

/** The address of data in the cache. A prefix addresses all below it. */
export type ReadKey = readonly unknown[];

/** Data that view models load and share through the cache. */
export type Read<Data> = {
  readonly key: ReadKey;
  /**
   * Loads the data. Pass the signal on to the network client: it cancels
   * the request once nobody needs the answer.
   */
  readonly run: (signal: AbortSignal) => Promise<RequestResult<Data>>;
  /**
   * How long loaded data counts as fresh, in milliseconds; 0 unless set,
   * so it loads again in the background when it is shown again.
   */
  readonly staleTime?: number;
  /** How long unused data stays, in milliseconds; 5 minutes unless set. */
  readonly gcTime?: number;
  /**
   * Whether a view model whose key changes keeps the data of the previous
   * key, as refreshing, until the new data is there.
   */
  readonly keepsPrevious?: boolean;
};

/** Data that loads page by page, such as the results of a search. */
export type PagedRead<Page, Position> = {
  readonly key: ReadKey;
  /** Loads the page at position. Pass the signal on like in a Read. */
  readonly run: (
    position: Position,
    signal: AbortSignal,
  ) => Promise<RequestResult<Page>>;
  /** The position of the first page. */
  readonly first: Position;
  /** The position after the pages so far; null or undefined at the end. */
  readonly next: (
    last: Page,
    pages: readonly Page[],
  ) => Position | null | undefined;
  readonly keepsPrevious?: boolean;
};

/** Fits data of every type, as it returns what it gets. */
const keepPrevious = keepPreviousData as (previous: unknown) => never;

/** The options of TanStack Query for a read. */
export function queryOptionsOf<Data>(read: Read<Data>) {
  return {
    queryKey: read.key,
    queryFn: async (context: { readonly signal: AbortSignal }): Promise<Data> =>
      dataOrReject(await read.run(context.signal)),
    staleTime: read.staleTime,
    gcTime: read.gcTime,
    placeholderData: read.keepsPrevious === true ? keepPrevious : undefined,
    // The network client repeats requests where that is safe (ADR 051).
    retry: false,
  };
}

/** The options of TanStack Query for a paged read. */
export function pagedQueryOptionsOf<Page, Position>(
  read: PagedRead<Page, Position>,
) {
  return {
    queryKey: read.key,
    queryFn: async (context: {
      readonly pageParam?: unknown;
      readonly signal: AbortSignal;
    }): Promise<Page> =>
      dataOrReject(
        // Always a position of this read: first, or what next returned.
        await read.run(context.pageParam as Position, context.signal),
      ),
    initialPageParam: read.first,
    getNextPageParam: read.next,
    placeholderData: read.keepsPrevious === true ? keepPrevious : undefined,
    retry: false,
  };
}

/**
 * TanStack Query knows a failure only as a rejection. The failure is
 * rejected as it is, never wrapped in an Error (ADR 037). That of a
 * cancelled request is ignored, as TanStack cancelled the query itself.
 */
function dataOrReject<Data>(
  result: RequestResult<Data>,
): Data | Promise<never> {
  return result.kind === "success"
    ? result.data
    : Promise.reject(result satisfies RequestFailure);
}
