import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createSemestersApiGateway } from "./semesters-api-gateway";

const serverError = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

const gatewayFor = (result: RequestResult<unknown>) =>
  createSemestersApiGateway({
    call: vi.fn(async () => result),
  } as unknown as RpcClient);

const position = {
  id: null,
  displayName: "Senior",
  abbreviation: "x",
  isCharge: true,
};

describe("a change of semesters", () => {
  it("turns the business errors into refusals", async () => {
    for (const [code, kind] of [
      [4, "start-taken"],
      [7, "own-charge"],
      [99, "refused"],
    ] as const) {
      const gateway = gatewayFor(serverError(422, code));
      await expect(gateway.deleteSemester("s")).resolves.toEqual({ kind });
      await expect(gateway.savePosition(position)).resolves.toEqual({ kind });
    }
  });

  it("passes other failures on", async () => {
    for (const failure of [
      serverError(500, 4),
      { kind: "unreachable" },
    ] as const) {
      const gateway = gatewayFor(failure);
      await expect(gateway.deleteSemester("s")).resolves.toEqual(failure);
      await expect(gateway.savePosition(position)).resolves.toEqual(failure);
    }
  });
});

describe("saving the settings", () => {
  const save = (result: RequestResult<unknown>) =>
    gatewayFor(result).saveSettings({ handoverDays: 14 });

  it("is rejected for a handover period the backend refuses", async () => {
    await expect(save(serverError(400, null))).resolves.toEqual({
      kind: "rejected",
    });
  });

  it("passes other failures on", async () => {
    const failure = serverError(403, null);
    await expect(save(failure)).resolves.toEqual(failure);
  });
});
