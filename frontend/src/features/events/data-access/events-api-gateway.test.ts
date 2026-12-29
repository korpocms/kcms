import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createEventsApiGateway } from "./events-api-gateway";

const serverError = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createEventsApiGateway({ call } as unknown as RpcClient),
  };
}

describe("a change of events", () => {
  it("turns the business errors into refusals", async () => {
    for (const [code, kind] of [
      [2, "title-missing"],
      [3, "ends-before-start"],
      [8, "in-use"],
      [99, "refused"],
    ] as const) {
      const { gateway } = gatewayFor(serverError(422, code));
      await expect(gateway.deleteObligation("o")).resolves.toEqual({ kind });
      await expect(gateway.duplicateEvent("e")).resolves.toEqual({ kind });
    }
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(500, 2), { kind: "timeout" }] as const) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.deleteEvent("e")).resolves.toEqual(failure);
      await expect(gateway.duplicateEvent("e")).resolves.toEqual(failure);
    }
  });

  it("names what it saved, and never repeats creating it", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { id: "copy" },
    });
    await expect(gateway.duplicateEvent("e")).resolves.toEqual({
      kind: "done",
      id: "copy",
    });
    expect(call).toHaveBeenCalledWith(
      "v1/events.duplicate",
      { id: "e" },
      { retries: 0 },
    );
  });
});

describe("the page of an event", () => {
  const { signal } = new AbortController();

  it("is null for an unknown event", async () => {
    const { gateway } = gatewayFor(serverError(422, 1));
    await expect(gateway.page("weg", signal)).resolves.toEqual({
      kind: "success",
      data: null,
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(422, 2), serverError(404, 1)]) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.page("weg", signal)).resolves.toEqual(failure);
    }
  });
});
