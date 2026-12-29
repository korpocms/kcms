import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createBierfamilieApiGateway } from "./bierfamilie-api-gateway";

const serverError = (
  status: number,
  code: number | null = null,
): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

function gatewayWith(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return createBierfamilieApiGateway({ call } as unknown as RpcClient);
}

const signal = new AbortController().signal;

describe("the Bierfamilie section", () => {
  it("is hidden without the permission", async () => {
    await expect(
      gatewayWith(serverError(403)).profile("anna", signal),
    ).resolves.toEqual({ kind: "success", data: { kind: "hidden" } });
  });

  it("passes other failures on", async () => {
    await expect(
      gatewayWith({ kind: "timeout" }).profile("anna", signal),
    ).resolves.toEqual({ kind: "timeout" });
  });
});

describe("the links of a time", () => {
  it("are none without the permission", async () => {
    await expect(
      gatewayWith(serverError(403)).links("2026-10-01", "2027-04-01", signal),
    ).resolves.toEqual({ kind: "success", data: [] });
  });

  it("pass other failures on", async () => {
    await expect(
      gatewayWith(serverError(500)).links("2026-10-01", "2027-04-01", signal),
    ).resolves.toEqual(serverError(500));
  });
});

describe("setting the Leibbursch", () => {
  it("tells the refusals apart", async () => {
    for (const [code, kind] of [
      [1, "unknown-member"],
      [2, "self-as-leibbursch"],
      [3, "missing-since"],
    ] as const) {
      await expect(
        gatewayWith(serverError(422, code)).setLeibbursch("anna", "bert", null),
      ).resolves.toEqual({ kind });
    }
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(422, 99), serverError(500)]) {
      await expect(
        gatewayWith(failure).setLeibbursch("anna", "bert", null),
      ).resolves.toEqual(failure);
    }
  });
});
