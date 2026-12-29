import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createAssociationApiGateway } from "./association-api-gateway";

const serverError = (
  status: number,
  code: number | null = null,
  more: Partial<Extract<RequestFailure, { kind: "serverError" }>> = {},
): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
  ...more,
});

function gatewayWith(
  result: RequestResult<unknown>,
  call = vi.fn(async (..._request: unknown[]) => result),
) {
  return createAssociationApiGateway({ call } as unknown as RpcClient);
}

const signal = new AbortController().signal;

describe("saving the settings", () => {
  const save = (result: RequestResult<unknown>) =>
    gatewayWith(result).saveSettings({
      name: "Verein",
      addresses: [],
      theme: "green",
    });

  it("sends every value", async () => {
    const settings = { name: "Verein", addresses: [], theme: "green" } as const;
    const success = { kind: "success", data: settings } as const;
    const call = vi.fn(async (..._request: unknown[]) => success);

    await expect(
      gatewayWith(success, call).saveSettings(settings),
    ).resolves.toEqual({ kind: "saved", settings });
    expect(call).toHaveBeenCalledWith("v1/association.settings.save", settings);
  });

  it("names the refused values", async () => {
    const errors = ["/name", "/addresses/1", "/addresses", "/other"].map(
      (pointer) => ({ pointer, detail: "" }),
    );
    await expect(save(serverError(400, null, { errors }))).resolves.toEqual({
      kind: "rejected",
      problems: [
        { kind: "name" },
        { kind: "address", index: 1 },
        { kind: "addresses" },
        { kind: "settings" },
      ],
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(500), { kind: "timeout" }] as const) {
      await expect(save(failure)).resolves.toEqual(failure);
    }
  });
});

describe("the name", () => {
  it("is null while none is set", async () => {
    await expect(
      gatewayWith({ kind: "success", data: { name: null } }).name(signal),
    ).resolves.toEqual({ kind: "success", data: null });
  });
});
