import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createRegistrationApiGateway } from "./registration-api-gateway";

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
  return createRegistrationApiGateway({ call } as unknown as RpcClient);
}

const signal = new AbortController().signal;

describe("deciding on a request", () => {
  it.each([
    [422, 3, "email-taken"],
    [422, 5, "member-has-account"],
    [422, 99, "refused"],
    [403, null, "not-permitted"],
  ] as const)(
    "with status %i and code %s is %s",
    async (status, code, kind) => {
      const gateway = gatewayWith(serverError(status, code));
      await expect(gateway.archive("anna")).resolves.toEqual({ kind });
      await expect(gateway.create("anna", null)).resolves.toEqual({ kind });
    },
  );

  it("passes other failures on", async () => {
    for (const failure of [serverError(500), { kind: "timeout" }] as const) {
      const gateway = gatewayWith(failure);
      await expect(gateway.restore("anna")).resolves.toEqual(failure);
      await expect(gateway.create("anna", null)).resolves.toEqual(failure);
    }
  });
});

describe("sending a request", () => {
  const draft = {
    email: "anna@example.org",
    firstName: "Anna",
    lastName: "Beispiel",
    birthday: "2000-01-01",
    website: "",
  };

  it("is refused as invalid or fails", async () => {
    await expect(gatewayWith(serverError(422)).submit(draft)).resolves.toEqual({
      kind: "invalid",
    });
    await expect(gatewayWith(serverError(500)).submit(draft)).resolves.toEqual(
      serverError(500),
    );
  });
});

describe("the choices of members", () => {
  it("are data without the permission, so they are no failure", async () => {
    await expect(
      gatewayWith(serverError(403)).memberChoices(signal),
    ).resolves.toEqual({ kind: "success", data: "not-permitted" });
    await expect(
      gatewayWith(serverError(500)).memberChoices(signal),
    ).resolves.toEqual(serverError(500));
  });
});
