import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import { createPackagesApiGateway } from "./packages-api-gateway";
import type { components } from "./packages-api-types";

type Overview = components["schemas"]["UpdatesOverview"];

const UP_TO_DATE: Overview = {
  installedVersion: "1.4.2",
  mode: "automatic",
  lastCheck: null,
  lastCompleted: null,
  update: null,
};

const UPDATE = {
  id: "u-1",
  version: "1.5.0",
  changesUrl: "https://example.org/changes",
} as const;

function read(result: RequestResult<Overview>) {
  const call = vi.fn(async () => result);
  return createPackagesApiGateway({ call } as unknown as RpcClient).updates(
    new AbortController().signal,
  );
}

const readUpdate = (update: Overview["update"]) =>
  read({ kind: "success", data: { ...UP_TO_DATE, update } });

describe("the state of the updates", () => {
  it("has its times as dates", async () => {
    await expect(
      read({
        kind: "success",
        data: {
          ...UP_TO_DATE,
          lastCheck: { at: "2026-12-31T10:00:00+00:00", failed: true },
          lastCompleted: { version: "1.4.2", at: "2026-12-01T08:00:00+00:00" },
        },
      }),
    ).resolves.toEqual({
      kind: "success",
      data: {
        ...UP_TO_DATE,
        lastCheck: { at: new Date("2026-12-31T10:00:00Z"), failed: true },
        lastCompleted: {
          version: "1.4.2",
          at: new Date("2026-12-01T08:00:00Z"),
        },
      },
    });
  });

  it("tells a failure with and without a retry", async () => {
    const failure = {
      step: "migrate",
      detail: "migrate: No.",
      at: "2026-12-31T11:00:00+00:00",
    } as const;
    await expect(
      readUpdate({
        ...UPDATE,
        state: "failed",
        failure: { ...failure, retryAt: "2026-12-31T12:00:00+00:00" },
      }),
    ).resolves.toMatchObject({
      data: {
        update: {
          progress: { failure: { retryAt: new Date("2026-12-31T12:00:00Z") } },
        },
      },
    });
    await expect(
      readUpdate({ ...UPDATE, state: "failed", failure }),
    ).resolves.toMatchObject({
      data: { update: { progress: { failure: { retryAt: null } } } },
    });
  });

  it("is invalid without the reason of its state", async () => {
    await expect(readUpdate({ ...UPDATE, state: "failed" })).resolves.toEqual({
      kind: "invalidResponse",
    });
    await expect(
      readUpdate({ ...UPDATE, state: "unsuitable" }),
    ).resolves.toEqual({ kind: "invalidResponse" });
  });

  it("passes failures on", async () => {
    await expect(read({ kind: "timeout" })).resolves.toEqual({
      kind: "timeout",
    });
  });
});

function gatewayAnswering(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createPackagesApiGateway({ call } as unknown as RpcClient),
  };
}

const refusal = (code: number) =>
  ({
    kind: "serverError",
    status: 409,
    code,
    title: "Failed",
    detail: "",
    errors: [],
    retryAfterSeconds: null,
  }) as const;

describe("where an installation stands", () => {
  const { signal } = new AbortController();

  it("reads nothing else once the new version answers", async () => {
    const { gateway } = gatewayAnswering({
      kind: "success",
      // As a later version may answer.
      data: { installedVersion: "1.5.0", update: { state: "unknown" } },
    });
    await expect(gateway.standing("1.5.0", signal)).resolves.toEqual({
      kind: "success",
      data: { installedVersion: "1.5.0", overview: null },
    });
  });

  it("gets the pause at once and the state before it", async () => {
    const { call, gateway } = gatewayAnswering({
      kind: "success",
      data: UP_TO_DATE,
    });
    await expect(gateway.standing("1.5.0", signal)).resolves.toEqual({
      kind: "success",
      data: { installedVersion: "1.4.2", overview: UP_TO_DATE },
    });
    expect(call).toHaveBeenCalledWith(
      "v1/packages.updates.get",
      {},
      { signal, retries: 0, returnsUpdatePause: true },
    );
  });
});

describe("looking for updates", () => {
  it("tells the state it found, that KCMS is busy, or the failure", async () => {
    await expect(
      gatewayAnswering({ kind: "success", data: UP_TO_DATE }).gateway.check(),
    ).resolves.toEqual({ kind: "checked", overview: UP_TO_DATE });
    await expect(gatewayAnswering(refusal(1)).gateway.check()).resolves.toEqual(
      { kind: "busy" },
    );
    await expect(
      gatewayAnswering({ kind: "timeout" }).gateway.check(),
    ).resolves.toEqual({ kind: "timeout" });
  });
});

describe("installing an update", () => {
  it("is sent once with the id of the update", async () => {
    const { call, gateway } = gatewayAnswering({ kind: "success", data: {} });
    await expect(gateway.install("u-1")).resolves.toEqual({
      kind: "requested",
    });
    expect(call).toHaveBeenCalledWith(
      "v1/packages.updates.install",
      { updateId: "u-1" },
      { retries: 0, timeoutSeconds: 60 },
    );
  });

  it("tells why it is refused", async () => {
    const kinds = await Promise.all(
      [2, 3, 4, 99].map(
        async (code) =>
          (await gatewayAnswering(refusal(code)).gateway.install("u-1")).kind,
      ),
    );
    expect(kinds).toEqual([
      "superseded",
      "alreadyRunning",
      "unsuitable",
      "serverError",
    ]);
  });
});

describe("choosing the update mode", () => {
  const save = (result: RequestResult<unknown>) => {
    const call = vi.fn(async () => result);
    const saved = createPackagesApiGateway({
      call,
    } as unknown as RpcClient).saveMode("manual");
    return { call, saved };
  };

  it("sends the mode", async () => {
    const { call, saved } = save({ kind: "success", data: {} });
    await expect(saved).resolves.toEqual({ kind: "saved" });
    expect(call).toHaveBeenCalledWith("v1/packages.updates.mode.save", {
      mode: "manual",
    });
  });

  it("passes on a failure", async () => {
    const { saved } = save({ kind: "unreachable" });
    await expect(saved).resolves.toEqual({ kind: "unreachable" });
  });
});
