import { describe, expect, it, vi } from "vitest";
import { RequestPriority } from "../../../core/network/public-api/request-options";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createMembersApiGateway } from "./members-api-gateway";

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

function gatewayOn(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createMembersApiGateway({ call } as unknown as RpcClient),
  };
}

const PASSED_ON = [
  { kind: "timeout" },
  { kind: "unreachable" },
  serverError(500, null),
] as const;

describe("a member's photo", () => {
  it("loads in the background until its signal cancels it", () => {
    const { call, gateway } = gatewayOn({ kind: "timeout" });
    void gateway.photo("m1", "square", signal);
    expect(call).toHaveBeenCalledWith(
      "v1/members.photo.square.get",
      { id: "m1" },
      { signal, priority: RequestPriority.Background },
    );
  });

  it("is null when there is none, which is no failure", async () => {
    const { gateway } = gatewayOn(serverError(422, 16));
    await expect(gateway.photo("m1", "square", signal)).resolves.toEqual({
      kind: "success",
      data: null,
    });
  });

  it("fails otherwise", async () => {
    for (const failure of PASSED_ON) {
      await expect(
        gatewayOn(failure).gateway.photo("m1", "square", signal),
      ).resolves.toEqual(failure);
    }
  });
});

describe("a profile", () => {
  it("answers that there is no member", async () => {
    for (const [code, kind] of [
      [10, "no-own-member"],
      [1, "not-found"],
    ] as const) {
      await expect(
        gatewayOn(serverError(422, code)).gateway.profile(null, signal),
      ).resolves.toEqual({ kind: "success", data: { kind } });
    }
  });

  it("fails otherwise", async () => {
    for (const failure of PASSED_ON) {
      await expect(
        gatewayOn(failure).gateway.profile("m1", signal),
      ).resolves.toEqual(failure);
    }
  });
});

describe("changing members", () => {
  it("tells the refusals apart", async () => {
    const deleted = (code: number) =>
      gatewayOn(serverError(422, code)).gateway.deleteMember("m1");
    await expect(deleted(22)).resolves.toEqual({
      kind: "account-needs-member",
    });
    await expect(deleted(2)).resolves.toEqual({ kind: "refused" });
    const saved = (code: number) =>
      gatewayOn(serverError(422, code)).gateway.savePhoto("m1", "", "");
    await expect(saved(17)).resolves.toEqual({ kind: "unsupported-image" });
    await expect(saved(18)).resolves.toEqual({ kind: "too-large" });
    await expect(saved(1)).resolves.toEqual({ kind: "refused" });
    await expect(
      gatewayOn(serverError(422, 11)).gateway.saveProfile("m1", {
        nickname: null,
        birthDate: null,
        birthPlace: null,
        vita: null,
        email: "x",
        mobile: null,
        phone: null,
        addresses: [],
      }),
    ).resolves.toEqual({ kind: "refused", reason: "invalid-email" });
  });

  it("passes other failures on", async () => {
    for (const failure of PASSED_ON) {
      const { gateway } = gatewayOn(failure);
      await expect(gateway.deleteMember("m1")).resolves.toEqual(failure);
      await expect(gateway.savePhoto("m1", "", "")).resolves.toEqual(failure);
      await expect(
        gateway.saveStatus({ id: null, displayName: "Fux" }),
      ).resolves.toEqual(failure);
    }
  });

  it("creates members and statuses only once", () => {
    const { call, gateway } = gatewayOn({ kind: "timeout" });
    void gateway.saveMember(null, "Max", "Muster");
    void gateway.saveStatus({ id: null, displayName: "Fux" });
    expect(call).toHaveBeenCalledTimes(2);
    for (const args of call.mock.calls as unknown[][]) {
      expect(args[2]).toEqual({ retries: 0 });
    }
  });
});
