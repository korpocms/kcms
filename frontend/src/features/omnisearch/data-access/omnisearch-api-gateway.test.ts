import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createOmnisearchApiGateway } from "./omnisearch-api-gateway";

const serverError = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

const signal = new AbortController().signal;

function search(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  const gateway = createOmnisearchApiGateway({ call } as unknown as RpcClient);
  return { call, answer: gateway.query({ kinds: [] }, signal) };
}

describe("the global search", () => {
  it("can be cancelled", () => {
    expect(search({ kind: "timeout" }).call).toHaveBeenCalledWith(
      "v1/omnisearch.query",
      { kinds: [] },
      { signal },
    );
  });

  it("answers that a filter is unknown", async () => {
    await expect(search(serverError(422, 1)).answer).resolves.toEqual({
      kind: "success",
      data: { kind: "unknown-filter" },
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [
      { kind: "timeout" },
      serverError(422, 2),
      serverError(500, null),
    ] as const) {
      await expect(search(failure).answer).resolves.toEqual(failure);
    }
  });
});
