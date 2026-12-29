import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiProblem, ApiUnreachable } from "./api-problem";
import {
  createLegacyFileClient,
  createLegacyRpcClient,
} from "./legacy-clients";
import { createNetwork } from "./network";
import { RequestPriority } from "./request-options";

const send = vi.fn<typeof fetch>();

function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

/** An answer whose headers arrive but whose body never ends. */
function endlessBody(signal: AbortSignal | null | undefined): Response {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"id":'));
        signal?.addEventListener("abort", () => controller.error(new Error()));
      },
    }),
  );
}

function hangingUntilAborted(): void {
  send.mockImplementation(
    (_, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error()));
      }),
  );
}

const paths = () => send.mock.calls.map(([path]) => path);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", send);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  send.mockReset();
});

describe("the RPC client", () => {
  it("returns the data of a success", async () => {
    send.mockResolvedValue(json({ id: "1" }));
    const result = await createNetwork().rpc.call("v1/a.get", { x: 1 });
    expect(result).toEqual({ kind: "success", data: { id: "1" } });
    expect(send).toHaveBeenCalledWith(
      "/api/v1/a.get",
      expect.objectContaining({ method: "POST", body: '{"x":1}' }),
    );
  });

  it("returns the problem details of an error", async () => {
    const errors = [{ pointer: "/name", detail: "missing" }];
    send.mockResolvedValue(
      json({ title: "Bad", detail: "Why", code: 4, errors }, 422, {
        "Retry-After": "7",
      }),
    );
    expect(await createNetwork().rpc.call("v1/a.get", {})).toEqual({
      kind: "serverError",
      status: 422,
      code: 4,
      title: "Bad",
      detail: "Why",
      errors,
      retryAfterSeconds: 7,
    });
  });

  it("tells an answer that is no JSON from a lost connection", async () => {
    const { rpc } = createNetwork();
    send.mockResolvedValueOnce(new Response("<html>"));
    expect(await rpc.call("v1/a.get", {})).toEqual({ kind: "invalidResponse" });
    send.mockRejectedValueOnce(new TypeError());
    expect(await rpc.call("v1/a.get", {}, { retries: 0 })).toEqual({
      kind: "unreachable",
    });
  });

  it("repeats an error marked with X-Is-Retryable", async () => {
    send
      .mockResolvedValueOnce(json({}, 500, { "X-Is-Retryable": "true" }))
      .mockResolvedValueOnce(json({ id: "1" }));
    const result = createNetwork(() => 0).rpc.call("v1/a.get", {});
    await vi.advanceTimersByTimeAsync(500);
    expect(await result).toMatchObject({ kind: "success" });
  });

  it("never repeats a marked error with 0 retries", async () => {
    send.mockResolvedValue(json({}, 500, { "X-Is-Retryable": "true" }));
    const { rpc } = createNetwork();
    expect(await rpc.call("v1/a.send", {}, { retries: 0 })).toMatchObject({
      status: 500,
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("times out after 10 seconds or the time of the call", async () => {
    hangingUntilAborted();
    const { rpc } = createNetwork();
    const ends: string[] = [];
    void rpc
      .call("v1/a.get", {}, { retries: 0 })
      .then(({ kind }) => ends.push(`default ${kind}`));
    void rpc
      .call("v1/a.slow", {}, { retries: 0, timeoutSeconds: 30 })
      .then(({ kind }) => ends.push(`slow ${kind}`));
    await vi.advanceTimersByTimeAsync(9999);
    expect(ends).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(ends).toEqual(["default timeout"]);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(ends).toEqual(["default timeout", "slow timeout"]);
  });

  it("tells a timeout from an abort while reading the body", async () => {
    send.mockImplementation(async (_, init) => endlessBody(init?.signal));
    const { rpc } = createNetwork();
    const controller = new AbortController();
    const slow = rpc.call("v1/a.get", {}, { retries: 0 });
    const aborted = rpc.call("v1/a.get", {}, { signal: controller.signal });
    await vi.advanceTimersByTimeAsync(5000);
    controller.abort();
    expect(await aborted).toEqual({ kind: "cancelled" });
    await vi.advanceTimersByTimeAsync(5000);
    expect(await slow).toEqual({ kind: "timeout" });
  });
});

describe("the queue of the network", () => {
  it("is shared by RPC calls and downloads", async () => {
    hangingUntilAborted();
    const { rpc, files, setParallelRequests } = createNetwork();
    void files.download("/content/file 1");
    void rpc.call("v1/a.1", {});
    void files.download("/content/file 2");
    void rpc.call("v1/a.2", {}, { priority: RequestPriority.Background });
    void rpc.call("v1/a.3", {});
    expect(paths()).toEqual(["/content/file 1", "/api/v1/a.1"]);
    setParallelRequests(3);
    setParallelRequests(4);
    setParallelRequests(5);
    expect(paths().slice(2)).toEqual([
      "/api/v1/a.3",
      "/content/file 2",
      "/api/v1/a.2",
    ]);
  });

  it("shows the notice while a download keeps a call waiting", async () => {
    hangingUntilAborted();
    const { rpc, files, transferNotice, setParallelRequests } = createNetwork();
    setParallelRequests(1);
    void files.download("/content/file");
    void rpc.call("v1/a.get", {});
    expect(transferNotice.isShown()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(transferNotice.isShown()).toBe(true);
    setParallelRequests(2);
    expect(transferNotice.isShown()).toBe(false);
  });
});

describe("the file client", () => {
  it("returns the file with the name the server gave it", async () => {
    send.mockResolvedValue(
      new Response("text", {
        headers: { "Content-Disposition": 'attachment; filename="a b.txt"' },
      }),
    );
    const result = await createNetwork().files.download("/content/x");
    expect(result).toMatchObject({
      kind: "success",
      data: { fileName: "a b.txt" },
    });
  });

  it("returns the problem details of an error", async () => {
    send.mockResolvedValue(json({ title: "Gone", code: 2 }, 422));
    expect(await createNetwork().files.download("/content/x")).toMatchObject({
      kind: "serverError",
      status: 422,
      code: 2,
    });
  });
});

describe("the legacy clients", () => {
  it("resolve with the data", async () => {
    send.mockResolvedValue(json({ id: "1" }));
    const rpc = createLegacyRpcClient(createNetwork().rpc);
    expect(await rpc.call("v1/a.get", {})).toEqual({ id: "1" });
  });

  it("reject with ApiProblem for an error response", async () => {
    send.mockImplementation(async () =>
      json({ title: "No", detail: "Why", code: 3 }, 422),
    );
    const { rpc, files } = createNetwork();
    for (const request of [
      createLegacyRpcClient(rpc).call("v1/a.get", {}),
      createLegacyFileClient(files).download("/content/x"),
    ]) {
      const error = await request.catch((reason: unknown) => reason);
      expect(error).toBeInstanceOf(ApiProblem);
      expect(error).toMatchObject({ status: 422, code: 3, detail: "Why" });
    }
  });

  it("reject with ApiUnreachable for everything else", async () => {
    const rpc = createLegacyRpcClient(createNetwork().rpc);
    send.mockResolvedValueOnce(new Response("<html>"));
    await expect(rpc.call("v1/a.get", {})).rejects.toThrow(ApiUnreachable);
    send.mockRejectedValueOnce(new TypeError());
    await expect(rpc.call("v1/a.get", {}, { retries: 0 })).rejects.toThrow(
      ApiUnreachable,
    );
  });
});
