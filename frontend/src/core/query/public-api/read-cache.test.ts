import {
  InfiniteQueryObserver,
  MutationObserver,
  QueryObserver,
} from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { RequestResult } from "../../result/public-api/request-result";
import {
  type ChangeDefinition,
  type ChangeOutcome,
  mutationOptionsOf,
} from "../internal/change-options";
import { clientBehind } from "../internal/client-behind";
import { pagedQueryOptionsOf, queryOptionsOf } from "../internal/read-options";
import { pagedReadStateOf, readStateOf } from "../internal/read-state";
import { definePagedRead, defineRead, latestData, type Read } from "./read";
import { createReadCache, type ReadCache } from "./read-cache";

type Result = RequestResult<string>;

const success = (data: string): Result => ({ kind: "success", data });
const timeout: Result = { kind: "timeout" };

/** A read that is answered by hand and gives in to its signal. */
function heldRead(key: readonly unknown[] = ["a"]) {
  const signals: AbortSignal[] = [];
  const answers: ((result: Result) => void)[] = [];
  const read = defineRead<string>({
    key,
    run: (signal) =>
      new Promise((resolve) => {
        signals.push(signal);
        answers.push(resolve);
        signal.addEventListener("abort", () => resolve({ kind: "cancelled" }));
      }),
  });
  return { read, signals, answers };
}

/** Follows a read as useRead() does. */
function follow(cache: ReadCache, read: Read<string>) {
  const observer = new QueryObserver(clientBehind(cache), queryOptionsOf(read));
  const stop = observer.subscribe(() => {});
  return {
    stop,
    change: (next: Read<string>) => observer.setOptions(queryOptionsOf(next)),
    state: () =>
      readStateOf(
        observer.getCurrentResult() as Parameters<
          typeof readStateOf<string>
        >[0],
        true,
      ),
  };
}

describe("a read in the cache", () => {
  it("fails with the typed failure, asked only once", async () => {
    const run = vi.fn(async (): Promise<Result> => timeout);
    const shown = follow(createReadCache(), { key: ["a"], run });
    expect(shown.state()).toEqual({ kind: "loading" });
    await vi.waitFor(() =>
      expect(shown.state()).toEqual({
        kind: "failed",
        failure: { kind: "timeout" },
        previous: undefined,
        isRefreshing: false,
      }),
    );
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("keeps the data when loading it again fails", async () => {
    const cache = createReadCache();
    const run = vi.fn(async (): Promise<Result> => timeout);
    run.mockResolvedValueOnce(success("old"));
    const shown = follow(cache, { key: ["a"], run });
    await vi.waitFor(() => expect(latestData(shown.state())).toBe("old"));
    await cache.invalidate(["a"]);
    expect(shown.state()).toEqual({
      kind: "failed",
      failure: { kind: "timeout" },
      previous: "old",
      isRefreshing: false,
    });
    run.mockResolvedValueOnce(success("new"));
    await cache.invalidate([]);
    expect(shown.state()).toMatchObject({ kind: "loaded", data: "new" });
  });

  it("cancels a request nobody needs any more", async () => {
    const cache = createReadCache();
    const { read, signals, answers } = heldRead();
    const shown = follow(cache, read);
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    shown.stop();
    expect(signals[0]?.aborted).toBe(true);
    const again = follow(cache, read);
    expect(again.state()).toEqual({ kind: "loading" });
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    answers[1]?.(success("a"));
    await vi.waitFor(() => expect(latestData(again.state())).toBe("a"));
  });

  it("shows the previous data while the next key loads", async () => {
    const cache = createReadCache();
    const first = { ...heldRead(["search", "a"]).read, keepsPrevious: true };
    const second = heldRead(["search", "b"]);
    cache.set(first, "for a");
    const shown = follow(cache, { ...first, staleTime: Infinity });
    shown.change({ ...second.read, keepsPrevious: true });
    expect(shown.state()).toEqual({
      kind: "loaded",
      data: "for a",
      isRefreshing: true,
    });
    await vi.waitFor(() => expect(second.answers).toHaveLength(1));
    second.answers[0]?.(success("for b"));
    await vi.waitFor(() => expect(latestData(shown.state())).toBe("for b"));
  });
});

describe("a paged read", () => {
  it("keeps its pages when the next one fails, and tries it again", async () => {
    const run = vi.fn(
      async (offset: number): Promise<Result> => success(`from ${offset}`),
    );
    const read = definePagedRead({
      key: ["pages"],
      run,
      first: 0,
      next: (_last, pages) => (pages.length < 2 ? pages.length : null),
    });
    const observer = new InfiniteQueryObserver(
      clientBehind(createReadCache()),
      pagedQueryOptionsOf(read),
    );
    observer.subscribe(() => {});
    const state = () =>
      pagedReadStateOf(
        observer.getCurrentResult() as Parameters<
          typeof pagedReadStateOf<string>
        >[0],
        true,
      );
    await vi.waitFor(() =>
      expect(state()).toMatchObject({ data: ["from 0"], more: "available" }),
    );
    run.mockResolvedValueOnce(timeout);
    await observer.fetchNextPage();
    expect(state()).toEqual({
      kind: "loaded",
      data: ["from 0"],
      isRefreshing: false,
      more: "failed",
    });
    await observer.fetchNextPage();
    expect(state()).toMatchObject({ data: ["from 0", "from 1"], more: "none" });
  });
});

describe("loading in a route loader", () => {
  it("rejects with the failure itself", async () => {
    const cache = createReadCache();
    const run = vi.fn(async (): Promise<Result> => timeout);
    await expect(cache.load({ key: ["a"], run })).rejects.toBe(timeout);
    run.mockResolvedValueOnce(success("a"));
    await expect(cache.load({ key: ["a"], run })).resolves.toBe("a");
  });

  it("takes loaded data from the cache", async () => {
    const cache = createReadCache();
    const { read, signals } = heldRead();
    cache.set(read, "a");
    await expect(cache.load(read)).resolves.toBe("a");
    expect(signals).toHaveLength(0);
  });

  it("asks again when a component cancelled the shared request", async () => {
    const cache = createReadCache();
    const { read, signals, answers } = heldRead();
    const loaded = cache.load(read);
    const shown = follow(cache, read);
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    shown.stop();
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    answers[1]?.(success("a"));
    await expect(loaded).resolves.toBe("a");
  });
});

describe("clearing the cache", () => {
  it("forgets everything but what is below the exception", async () => {
    const cache = createReadCache();
    const kept = heldRead(["access", "link", "x"]).read;
    const gone = heldRead(["members"]);
    cache.set(kept, "kept");
    cache.set(gone.read, "gone");
    cache.clear(["access", "link"]);
    await expect(cache.load(kept)).resolves.toBe("kept");
    void cache.load(gone.read);
    await vi.waitFor(() => expect(gone.signals).toHaveLength(1));
  });
});

describe("a change", () => {
  const execute = <Outcome extends ChangeOutcome>(
    change: ChangeDefinition<Outcome, string>,
  ) =>
    new MutationObserver(
      clientBehind(createReadCache()),
      mutationOptionsOf(change),
    ).mutate("input");

  it("reports a failure as an outcome and settles after it", async () => {
    const calls: unknown[] = [];
    await execute({
      run: async () => timeout,
      onOutcome: async (outcome, input) => {
        await Promise.resolve();
        calls.push([outcome.kind, input]);
      },
      onSettled: (input) => {
        calls.push(input);
      },
    });
    expect(calls).toEqual([["timeout", "input"], "input"]);
  });

  it("does not report a cancelled request", async () => {
    const onOutcome = vi.fn();
    const onSettled = vi.fn();
    await execute({
      run: async (): Promise<Result> => ({ kind: "cancelled" }),
      onOutcome,
      onSettled,
    });
    expect(onOutcome).not.toHaveBeenCalled();
    expect(onSettled).toHaveBeenCalledWith("input");
  });
});
