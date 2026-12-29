import { describe, expect, it } from "vitest";
import {
  type PagedQueryResult,
  pagedReadStateOf,
  type QueryResult,
  readStateOf,
} from "./read-state";

const timeout = { kind: "timeout" } as const;

function query(result: Partial<QueryResult<string>>): QueryResult<string> {
  return {
    status: "success",
    data: undefined,
    error: null,
    isFetching: false,
    ...result,
  };
}

describe("the state of a read", () => {
  it("is idle while nothing is asked for", () => {
    expect(readStateOf(query({ status: "pending" }), false)).toEqual({
      kind: "idle",
    });
  });

  it("is loading until the first answer", () => {
    expect(
      readStateOf(query({ status: "pending", isFetching: true }), true),
    ).toEqual({ kind: "loading" });
  });

  it("holds the data and whether newer data is on its way", () => {
    expect(readStateOf(query({ data: "a" }), true)).toEqual({
      kind: "loaded",
      data: "a",
      isRefreshing: false,
    });
    expect(readStateOf(query({ data: "a", isFetching: true }), true)).toEqual({
      kind: "loaded",
      data: "a",
      isRefreshing: true,
    });
  });

  it("holds the failure and the data from before it", () => {
    expect(
      readStateOf(query({ status: "error", error: timeout }), true),
    ).toEqual({
      kind: "failed",
      failure: timeout,
      previous: undefined,
      isRefreshing: false,
    });
    expect(
      readStateOf(
        query({ status: "error", error: timeout, data: "a", isFetching: true }),
        true,
      ),
    ).toEqual({
      kind: "failed",
      failure: timeout,
      previous: "a",
      isRefreshing: true,
    });
  });

  it("never shows a cancelled request", () => {
    const cancelled = {
      status: "error",
      error: { kind: "cancelled" },
    } as const;
    expect(readStateOf(query(cancelled), true)).toEqual({ kind: "loading" });
    expect(readStateOf(query({ ...cancelled, data: "a" }), true)).toEqual({
      kind: "loaded",
      data: "a",
      isRefreshing: false,
    });
  });

  it("throws a bug until the read is tried again", () => {
    const bug = new TypeError("x is undefined");
    const broken = query({ status: "error", error: bug, data: "a" });
    expect(() => readStateOf(broken, true)).toThrow(bug);
    expect(readStateOf({ ...broken, isFetching: true }, true)).toEqual({
      kind: "loaded",
      data: "a",
      isRefreshing: true,
    });
  });
});

describe("the state of a paged read", () => {
  const paged = (
    result: Partial<PagedQueryResult<string>>,
  ): PagedQueryResult<string> => ({
    status: "success",
    data: { pages: ["a", "b"] },
    error: null,
    isFetching: false,
    hasNextPage: true,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    ...result,
  });
  const loaded = { kind: "loaded", data: ["a", "b"], isRefreshing: false };

  it("says what is after the pages", () => {
    expect(pagedReadStateOf(paged({}), true)).toEqual({
      ...loaded,
      more: "available",
    });
    expect(pagedReadStateOf(paged({ hasNextPage: false }), true)).toEqual({
      ...loaded,
      more: "none",
    });
  });

  it("tells a next page from a refresh", () => {
    expect(
      pagedReadStateOf(
        paged({ isFetching: true, isFetchingNextPage: true }),
        true,
      ),
    ).toEqual({ ...loaded, more: "loading" });
    expect(pagedReadStateOf(paged({ isFetching: true }), true)).toEqual({
      ...loaded,
      isRefreshing: true,
      more: "available",
    });
  });

  it("keeps the pages when the next one fails", () => {
    expect(
      pagedReadStateOf(
        paged({ status: "error", error: timeout, isFetchNextPageError: true }),
        true,
      ),
    ).toEqual({ ...loaded, more: "failed" });
  });

  it("fails with the pages from before when a refresh fails", () => {
    expect(
      pagedReadStateOf(paged({ status: "error", error: timeout }), true),
    ).toEqual({
      kind: "failed",
      failure: timeout,
      previous: ["a", "b"],
      isRefreshing: false,
    });
  });

  it("is idle or loading without pages", () => {
    const pending = paged({ status: "pending", data: undefined });
    expect(pagedReadStateOf(pending, false)).toEqual({ kind: "idle" });
    expect(pagedReadStateOf(pending, true)).toEqual({ kind: "loading" });
  });
});
