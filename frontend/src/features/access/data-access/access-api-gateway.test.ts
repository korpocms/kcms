import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createAccessApiGateway } from "./access-api-gateway";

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
  return createAccessApiGateway({ call } as unknown as RpcClient);
}

const signal = new AbortController().signal;

describe("signing in", () => {
  const login = (result: RequestResult<unknown>) =>
    gatewayWith(result).login("anna@example.org", "geheim");

  it("tells wrong credentials from too many attempts", async () => {
    await expect(login(serverError(422, 1))).resolves.toEqual({
      kind: "invalid-credentials",
    });
    await expect(
      login(serverError(429, null, { retryAfterSeconds: 30 })),
    ).resolves.toEqual({ kind: "throttled", retryAfterSeconds: 30 });
    await expect(login(serverError(429))).resolves.toEqual({
      kind: "throttled",
      retryAfterSeconds: 60,
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [
      serverError(422, 99),
      serverError(500),
      { kind: "timeout" },
    ] as const) {
      await expect(login(failure)).resolves.toEqual(failure);
    }
  });
});

describe("a password link", () => {
  it("is loaded as invalid, so it is no failure", async () => {
    await expect(
      gatewayWith(serverError(422, 7)).inspectPasswordLink("token", signal),
    ).resolves.toEqual({ kind: "success", data: { kind: "invalid" } });
    await expect(
      gatewayWith(serverError(500)).inspectPasswordLink("token", signal),
    ).resolves.toEqual(serverError(500));
  });

  it("refuses to be used by the reason", async () => {
    const use = (result: RequestResult<unknown>) =>
      gatewayWith(result).setPasswordWithLink("token", "geheim");
    await expect(use(serverError(422, 7))).resolves.toEqual({
      kind: "invalid-link",
    });
    await expect(use(serverError(422, 8))).resolves.toEqual({
      kind: "password-rejected",
    });
    await expect(use(serverError(503))).resolves.toEqual(serverError(503));
  });

  it("is requested, unavailable, or throttled", async () => {
    const request = (result: RequestResult<unknown>) =>
      gatewayWith(result).requestPasswordReset("anna@example.org");
    await expect(request(serverError(422, 9))).resolves.toEqual({
      kind: "unavailable",
    });
    await expect(request(serverError(429))).resolves.toMatchObject({
      kind: "throttled",
    });
    await expect(request({ kind: "unreachable" })).resolves.toEqual({
      kind: "unreachable",
    });
  });
});

describe("the refusals of the user administration", () => {
  const cases = [
    ["setBlocked", 3, "last-administrator"],
    ["setBlocked", 12, "no-member"],
    ["setBlocked", 99, "refused"],
    ["issuePasswordLink", 9, "mail-unavailable"],
    ["issuePasswordLink", 99, "unknown-account"],
    ["sendInvitation", 10, "has-password"],
    ["sendInvitation", 11, "blocked"],
    ["sendInvitation", 99, "unknown-account"],
  ] as const;
  const run = (
    operation: (typeof cases)[number][0],
    result: RequestResult<unknown>,
  ) => {
    const gateway = gatewayWith(result);
    switch (operation) {
      case "setBlocked":
        return gateway.setBlocked("anna", true);
      case "issuePasswordLink":
        return gateway.issuePasswordLink("anna", "mail");
      case "sendInvitation":
        return gateway.sendInvitation("anna");
    }
  };

  it.each(cases)("%s with code %i is %s", async (operation, code, kind) => {
    await expect(run(operation, serverError(422, code))).resolves.toEqual({
      kind,
    });
    await expect(run(operation, serverError(500, code))).resolves.toEqual(
      serverError(500, code),
    );
  });
});

describe("the refusals of devices and group permissions", () => {
  it("have their own kinds", async () => {
    await expect(
      gatewayWith(serverError(422, 13)).createDevice("Handy"),
    ).resolves.toEqual({ kind: "invalid-name" });
    await expect(
      gatewayWith(serverError(422, 14)).createDevice("Handy"),
    ).resolves.toEqual({ kind: "too-many-devices" });
    await expect(
      gatewayWith(serverError(422, 15)).revokeDevice("handy"),
    ).resolves.toEqual({ kind: "unknown-device" });
    await expect(
      gatewayWith(serverError(422, 4)).setGroupPermissions("group", []),
    ).resolves.toEqual({ kind: "unknown-permission" });
  });
});
