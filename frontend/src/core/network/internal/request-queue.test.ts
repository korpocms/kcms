import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRequestQueue, type RequestQueue } from "./request-queue";

/** Runs named work that ends when finish(name) is called. */
function harness(queue: RequestQueue) {
  const started: string[] = [];
  const ends = new Map<string, () => void>();
  return {
    started,
    add(
      name: string,
      priority = 0,
      options: { isTransfer?: boolean; signal?: AbortSignal } = {},
    ) {
      return queue.run(
        { priority, isTransfer: false, ...options },
        () =>
          new Promise<string>((resolve) => {
            started.push(name);
            ends.set(name, () => resolve(name));
          }),
      );
    },
    async finish(name: string) {
      ends.get(name)?.();
      await vi.advanceTimersByTimeAsync(0);
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the request queue", () => {
  it("runs no more requests at once than the limit", async () => {
    const { started, add, finish } = harness(createRequestQueue(2));
    add("a");
    add("b");
    add("c");
    expect(started).toEqual(["a", "b"]);
    await finish("b");
    expect(started).toEqual(["a", "b", "c"]);
  });

  it("starts the highest priority first, equal ones as they came", async () => {
    const { started, add, finish } = harness(createRequestQueue(1));
    add("running");
    add("background 1", -20);
    add("transfer", -10);
    add("default 1");
    add("background 2", -20);
    add("default 2");
    add("urgent", 5);
    const order = [
      "running",
      "urgent",
      "default 1",
      "default 2",
      "transfer",
      "background 1",
      "background 2",
    ];
    for (const name of order) {
      await finish(name);
    }
    expect(started).toEqual(order);
  });

  it("starts waiting requests when the limit is raised", () => {
    const queue = createRequestQueue(1);
    const { started, add } = harness(queue);
    for (const name of ["a", "b", "c", "d"]) {
      add(name);
    }
    queue.setLimit(3);
    expect(started).toEqual(["a", "b", "c"]);
  });

  it("lets running requests end when the limit is lowered", async () => {
    const queue = createRequestQueue(3);
    const { started, add, finish } = harness(queue);
    const first = add("a");
    for (const name of ["b", "c", "d"]) {
      add(name);
    }
    queue.setLimit(1);
    await finish("a");
    expect(await first).toBe("a");
    await finish("b");
    expect(started).toEqual(["a", "b", "c"]);
    await finish("c");
    expect(started).toEqual(["a", "b", "c", "d"]);
  });

  it("frees the slot of work that rejects", async () => {
    const queue = createRequestQueue(1);
    const failing = queue.run({ priority: 0, isTransfer: false }, () =>
      Promise.reject(new Error("broken")),
    );
    await expect(failing).rejects.toThrow("broken");
    const { started, add } = harness(queue);
    add("next");
    expect(started).toEqual(["next"]);
  });

  it("never runs a request that aborts while it waits", async () => {
    const { started, add, finish } = harness(createRequestQueue(1));
    const controller = new AbortController();
    add("a");
    const aborted = add("b", 0, { signal: controller.signal });
    add("c");
    controller.abort();
    expect(await aborted).toBeNull();
    await finish("a");
    expect(started).toEqual(["a", "c"]);
  });

  it("never runs a request that was aborted before", async () => {
    const { started, add } = harness(createRequestQueue(1));
    expect(await add("a", 0, { signal: AbortSignal.abort() })).toBeNull();
    expect(started).toEqual([]);
  });

  it("removes its abort listener when the request starts", async () => {
    const { add, finish } = harness(createRequestQueue(1));
    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");
    add("a");
    add("b", 0, { signal });
    await finish("a");
    expect(added).toHaveBeenCalledTimes(1);
    expect(removed.mock.calls[0]?.[1]).toBe(added.mock.calls[0]?.[1]);
  });
});

describe("the notice about transfers", () => {
  it("shows once a request has waited a second behind a transfer", async () => {
    const queue = createRequestQueue(1);
    const { add, finish } = harness(queue);
    const listener = vi.fn();
    queue.subscribe(listener);
    add("upload", -10, { isTransfer: true });
    add("page");
    await vi.advanceTimersByTimeAsync(999);
    expect(queue.isBlockedByTransfer()).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(queue.isBlockedByTransfer()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    await finish("upload");
    expect(queue.isBlockedByTransfer()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("stays away while only background requests wait", async () => {
    const queue = createRequestQueue(1);
    const { add } = harness(queue);
    add("upload", -10, { isTransfer: true });
    add("member photo", -20);
    await vi.advanceTimersByTimeAsync(5000);
    expect(queue.isBlockedByTransfer()).toBe(false);
    add("page");
    await vi.advanceTimersByTimeAsync(1000);
    expect(queue.isBlockedByTransfer()).toBe(true);
  });

  it("stays away when only transfers wait or no transfer runs", async () => {
    const queue = createRequestQueue(1);
    const { add, finish } = harness(queue);
    add("page 1");
    add("page 2");
    add("upload 1", -10, { isTransfer: true });
    add("upload 2", -10, { isTransfer: true });
    await vi.advanceTimersByTimeAsync(5000);
    expect(queue.isBlockedByTransfer()).toBe(false);
    await finish("page 1");
    await finish("page 2");
    await vi.advanceTimersByTimeAsync(5000);
    expect(queue.isBlockedByTransfer()).toBe(false);
  });

  it("goes when the waiting request aborts", async () => {
    const queue = createRequestQueue(1);
    const { add } = harness(queue);
    const controller = new AbortController();
    add("upload", -10, { isTransfer: true });
    add("page", 0, { signal: controller.signal });
    await vi.advanceTimersByTimeAsync(1000);
    expect(queue.isBlockedByTransfer()).toBe(true);
    controller.abort();
    expect(queue.isBlockedByTransfer()).toBe(false);
  });

  it("calls no listener that unsubscribed", async () => {
    const queue = createRequestQueue(1);
    const { add } = harness(queue);
    const listener = vi.fn();
    queue.subscribe(listener)();
    add("upload", -10, { isTransfer: true });
    add("page");
    await vi.advanceTimersByTimeAsync(1000);
    expect(listener).not.toHaveBeenCalled();
  });
});
