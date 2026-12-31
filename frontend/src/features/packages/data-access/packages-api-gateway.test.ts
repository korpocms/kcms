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
