import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RequestResult } from "../../result/public-api/request-result";
import {
  type Attempt,
  createPerformRequest,
  type RequestSettings,
} from "./perform-request";
import { createRequestQueue } from "./request-queue";

const SETTINGS: RequestSettings = {
  priority: 0,
  isTransfer: false,
  retries: 1,
  timeoutSeconds: 10,
};
const SUCCESS: Attempt<string> = {
  result: { kind: "success", data: "answer" },
  isMarkedRetryable: false,
};

function serverError(
  status: number,
  { retryAfter = null as number | null, isMarkedRetryable = false } = {},
): Attempt<never> {
  return {
    result: {
      kind: "serverError",
      status,
      code: null,
      title: "",
      detail: "",
      errors: [],
      retryAfterSeconds: retryAfter,
    },
    isMarkedRetryable,
  };
}

/** Answers with the attempts in turn; an Error rejects. */
function answering(...attempts: (Attempt<string> | Error)[]) {
  return vi.fn((_: AbortSignal) => {
    const next = attempts.shift() ?? SUCCESS;
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  });
}

/** Never answers, and rejects when its signal aborts, like fetch. */
function hanging() {
  return vi.fn(
    (signal: AbortSignal) =>
      new Promise<Attempt<string>>((_, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
      }),
  );
}

function setUp({ limit = 1, random = 0 } = {}) {
  const queue = createRequestQueue(limit);
  return createPerformRequest(queue, () => random);
}

/** The result so far, or null while the request goes on. */
function observed(request: Promise<RequestResult<string>>) {
  const state: { result: RequestResult<string> | null } = { result: null };
  void request.then((result) => {
    state.result = result;
  });
  return state;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

describe("retries", () => {
  it.each([
    ["a lost connection", new TypeError("network down")],
    ["408", serverError(408)],
    ["429", serverError(429)],
    ["502", serverError(502)],
    ["503 without Retry-After", serverError(503)],
    ["504", serverError(504)],
    [
      "another error marked as retryable",
      serverError(500, { isMarkedRetryable: true }),
    ],
  ])("repeats after %s", async (_, failure) => {
    const send = answering(failure);
    const request = setUp()(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(499);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(await request).toEqual(SUCCESS.result);
  });

  it("repeats after a timeout", async () => {
    const send = hanging();
    const request = setUp()(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(10_500);
    expect(send).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await request).toEqual({ kind: "timeout" });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["success", SUCCESS],
    ["400", serverError(400)],
    ["401", serverError(401)],
    ["403", serverError(403)],
    ["422", serverError(422)],
    ["500", serverError(500)],
    [
      "an answer without JSON",
      {
        result: { kind: "invalidResponse" },
        isMarkedRetryable: false,
      } satisfies Attempt<string>,
    ],
  ])("does not repeat after %s", async (_, attempt) => {
    const send = answering(attempt);
    expect(await setUp()(SETTINGS, send)).toEqual(attempt.result);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a lost connection", new TypeError("network down")],
    ["503 without Retry-After", serverError(503)],
    ["a marked error", serverError(500, { isMarkedRetryable: true })],
  ])("never repeats after %s with 0 retries", async (_, failure) => {
    const send = answering(failure);
    const result = await setUp()({ ...SETTINGS, retries: 0 }, send);
    expect(result.kind).not.toBe("success");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("doubles the delay and gives up after the last retry", async () => {
    const send = answering(...[502, 502, 502, 502].map((s) => serverError(s)));
    const request = setUp()({ ...SETTINGS, retries: 3 }, send);
    for (const [index, delay] of [500, 1000, 2000].entries()) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(send).toHaveBeenCalledTimes(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(send).toHaveBeenCalledTimes(index + 2);
    }
    expect(await request).toMatchObject({ status: 502 });
  });

  it.each([
    [0, 500],
    [0.5, 550],
    [0.99, 599],
  ])("adds jitter for the random number %d", async (random, delay) => {
    const send = answering(serverError(502));
    const request = setUp({ random })(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    await request;
  });

  it("waits for a longer Retry-After, up to 10 seconds", async () => {
    const send = answering(serverError(429, { retryAfter: 10 }));
    const request = setUp()(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(9999);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    await request;
  });

  it("gives up on a Retry-After above 10 seconds", async () => {
    const send = answering(serverError(429, { retryAfter: 11 }));
    expect(await setUp()(SETTINGS, send)).toMatchObject({ status: 429 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe("the pause of an update", () => {
  it("is waited out with 0 retries", async () => {
    const send = answering(serverError(503, { retryAfter: 3 }));
    const request = setUp()({ ...SETTINGS, retries: 0 }, send);
    await vi.advanceTimersByTimeAsync(2999);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await request).toEqual(SUCCESS.result);
  });

  it("is returned at once if the call asks for it", async () => {
    const pause = serverError(503, { retryAfter: 3 });
    const send = answering(pause);
    expect(
      await setUp()({ ...SETTINGS, returnsUpdatePause: true }, send),
    ).toEqual(pause.result);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("does not stop the retries of a call that asks for it", async () => {
    const send = answering(serverError(503));
    const request = setUp()({ ...SETTINGS, returnsUpdatePause: true }, send);
    await vi.advanceTimersByTimeAsync(500);
    expect(await request).toEqual(SUCCESS.result);
  });

  it("waits at most 10 seconds, five times", async () => {
    const pause = serverError(503, { retryAfter: 60 });
    const send = answering(pause, pause, pause, pause, pause, pause);
    const request = setUp()(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(49_999);
    expect(send).toHaveBeenCalledTimes(5);
    await vi.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(6);
    expect(await request).toEqual(pause.result);
  });

  it("does not use up the retries", async () => {
    const send = answering(
      serverError(503, { retryAfter: 1 }),
      serverError(502),
    );
    const request = setUp()(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await request).toEqual(SUCCESS.result);
    expect(send).toHaveBeenCalledTimes(3);
  });
});

describe("the slot", () => {
  it.each([
    ["a retry", serverError(502)],
    ["an update pause", serverError(503, { retryAfter: 5 })],
  ])("is free for others during the delay of %s", async (_, failure) => {
    const perform = setUp({ limit: 1 });
    const send = answering(failure);
    const request = perform(SETTINGS, send);
    await vi.advanceTimersByTimeAsync(0);
    expect(await perform(SETTINGS, answering())).toEqual(SUCCESS.result);
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await request).toEqual(SUCCESS.result);
  });

  it("starts the timeout, not the wait before it", async () => {
    const perform = setUp({ limit: 1 });
    const once = { ...SETTINGS, retries: 0 };
    const first = observed(perform(once, hanging()));
    const second = observed(perform(once, hanging()));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(first.result).toEqual({ kind: "timeout" });
    await vi.advanceTimersByTimeAsync(9999);
    expect(second.result).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(second.result).toEqual({ kind: "timeout" });
  });

  it("reports the start once, when the queue grants it", async () => {
    const perform = setUp({ limit: 1 });
    const onStart = vi.fn();
    const first = perform({ ...SETTINGS, retries: 0 }, hanging());
    const second = perform(
      { ...SETTINGS, onStart },
      answering(serverError(502)),
    );
    await vi.advanceTimersByTimeAsync(9999);
    expect(onStart).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(500);
    await Promise.all([first, second]);
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});

describe("cancellation", () => {
  it("aborts a running request and does not repeat it", async () => {
    const controller = new AbortController();
    const send = hanging();
    const request = setUp()({ ...SETTINGS, signal: controller.signal }, send);
    controller.abort();
    expect(await request).toEqual({ kind: "cancelled" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("never sends a request that waits in the queue", async () => {
    const perform = setUp({ limit: 1 });
    const controller = new AbortController();
    const first = perform({ ...SETTINGS, retries: 0 }, hanging());
    const send = answering();
    const waiting = perform({ ...SETTINGS, signal: controller.signal }, send);
    controller.abort();
    expect(await waiting).toEqual({ kind: "cancelled" });
    await vi.advanceTimersByTimeAsync(10_000);
    await first;
    expect(send).not.toHaveBeenCalled();
  });

  it("ends the delay of a retry at once", async () => {
    const controller = new AbortController();
    const send = answering(serverError(502));
    const request = setUp()({ ...SETTINGS, signal: controller.signal }, send);
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();
    expect(await request).toEqual({ kind: "cancelled" });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("leaves no listener on the caller's signal", async () => {
    const { signal } = new AbortController();
    const added = vi.spyOn(signal, "addEventListener");
    const removed = vi.spyOn(signal, "removeEventListener");
    const request = setUp()(
      { ...SETTINGS, signal },
      answering(serverError(502)),
    );
    await vi.advanceTimersByTimeAsync(500);
    await request;
    const removedListeners = removed.mock.calls.map(([, listener]) => listener);
    expect(added).toHaveBeenCalled();
    for (const [, listener] of added.mock.calls) {
      expect(removedListeners).toContain(listener);
    }
  });
});
