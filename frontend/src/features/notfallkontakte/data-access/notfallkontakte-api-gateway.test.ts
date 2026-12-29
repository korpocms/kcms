import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createNotfallkontakteApiGateway } from "./notfallkontakte-api-gateway";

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
  return createNotfallkontakteApiGateway({ call } as unknown as RpcClient);
}

const signal = new AbortController().signal;

describe("the emergency contacts", () => {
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

describe("saving the emergency contacts", () => {
  it("tells the refusals apart", async () => {
    for (const [code, kind] of [
      [1, "nameMissing"],
      [2, "tooLong"],
      [3, "emailMalformed"],
      [4, "unknownContact"],
      [5, "unknownMember"],
      [6, "tooManyContacts"],
    ] as const) {
      await expect(
        gatewayWith(serverError(422, code)).saveContacts("anna", []),
      ).resolves.toEqual({ kind });
    }
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(422, 99), serverError(500)]) {
      await expect(
        gatewayWith(failure).saveContacts("anna", []),
      ).resolves.toEqual(failure);
    }
  });
});
