import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createInstallationApiGateway } from "./installation-api-gateway";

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

function gatewayWith(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return createInstallationApiGateway({ call } as unknown as RpcClient);
}

const steps = {
  claim: (result: RequestResult<unknown>) => gatewayWith(result).claim("ABCD"),
  configureDatabase: (result: RequestResult<unknown>) =>
    gatewayWith(result).configureDatabase({
      host: "localhost",
      port: 3306,
      name: "kcms",
      user: "kcms",
      password: "geheim",
    }),
  migrate: (result: RequestResult<unknown>) => gatewayWith(result).migrate(),
  createAdministrator: (result: RequestResult<unknown>) =>
    gatewayWith(result).createAdministrator({
      email: "anna@example.org",
      displayName: "Anna",
      password: "geheim",
    }),
};

describe("a step of the setup", () => {
  it.each([
    ["claim", 1, "wrong-code"],
    ["claim", 4, "wrong-state"],
    ["configureDatabase", 2, "claim-missing"],
    ["configureDatabase", 3, "connection-failed"],
    ["configureDatabase", 6, "privilege-missing"],
    ["configureDatabase", 4, "wrong-state"],
    ["migrate", 2, "claim-missing"],
    ["migrate", 4, "wrong-state"],
    ["createAdministrator", 2, "claim-missing"],
    ["createAdministrator", 5, "rejected"],
  ] as const)("%s with code %i is %s", async (step, code, kind) => {
    await expect(steps[step](serverError(422, code))).resolves.toEqual({
      kind,
    });
  });

  it("passes other failures on", async () => {
    for (const run of Object.values(steps)) {
      for (const failure of [
        serverError(422, 99),
        serverError(500),
        { kind: "timeout" },
      ] as const) {
        await expect(run(failure)).resolves.toEqual(failure);
      }
    }
  });

  it("waits after too many codes", async () => {
    await expect(
      steps.claim(serverError(429, null, { retryAfterSeconds: 90 })),
    ).resolves.toEqual({ kind: "throttled", retryAfterSeconds: 90 });
  });
});
