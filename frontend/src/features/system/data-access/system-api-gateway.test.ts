import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createSystemApiGateway } from "./system-api-gateway";

const serverError = (
  status: number,
  code: number | null = null,
): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "550 refused",
  errors: [],
  retryAfterSeconds: null,
});

function gatewayWith(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return createSystemApiGateway({ call } as unknown as RpcClient);
}

describe("the tick", () => {
  it("is sent once, behind other requests, with time for a full run", () => {
    const call = vi.fn(async () => ({ kind: "success", data: {} }));
    void createSystemApiGateway({ call } as unknown as RpcClient).tick();
    expect(call).toHaveBeenCalledWith(
      "v1/system.tick",
      {},
      {
        retries: 0,
        timeoutSeconds: 45,
        priority: -20,
        returnsUpdatePause: true,
      },
    );
  });
});

describe("the test mail", () => {
  it("is sent once, with time for the mail server", () => {
    const call = vi.fn(async () => ({ kind: "timeout" }));
    void createSystemApiGateway({
      call,
    } as unknown as RpcClient).sendTestMail();
    expect(call).toHaveBeenCalledWith(
      "v1/system.mail.test",
      {},
      { retries: 0, timeoutSeconds: 30 },
    );
  });

  it("tells the refusals apart", async () => {
    await expect(
      gatewayWith(serverError(422, 2)).sendTestMail(),
    ).resolves.toEqual({ kind: "unavailable" });
    await expect(
      gatewayWith(serverError(422, 3)).sendTestMail(),
    ).resolves.toEqual({ kind: "failed", reason: "550 refused" });
  });

  it("passes other failures on", async () => {
    for (const failure of [
      { kind: "timeout" },
      serverError(500),
    ] as const satisfies readonly RequestFailure[]) {
      await expect(gatewayWith(failure).sendTestMail()).resolves.toEqual(
        failure,
      );
    }
  });
});

describe("saving the mail settings", () => {
  const draft = {
    host: "",
    port: 25,
    encryption: "none",
    username: "",
    password: { kind: "keep" },
    senderAddress: "",
    headers: [],
    batchSize: 50,
  } as const;

  it("names the refused values", async () => {
    const refused = {
      ...serverError(400),
      errors: [
        { pointer: "/host", detail: "" },
        { pointer: "/headers/2/value", detail: "" },
      ],
    } as RequestFailure;
    await expect(gatewayWith(refused).saveMailSettings(draft)).resolves.toEqual(
      {
        kind: "rejected",
        problems: [
          { kind: "field", field: "host" },
          { kind: "header", index: 2, part: "value" },
        ],
      },
    );
  });

  it("passes other failures on", async () => {
    await expect(
      gatewayWith(serverError(500)).saveMailSettings(draft),
    ).resolves.toEqual(serverError(500));
  });
});

describe("saving the worker limit", () => {
  it("is rejected out of range", async () => {
    await expect(
      gatewayWith(serverError(400)).saveWorkerLimit(99),
    ).resolves.toEqual({ kind: "rejected" });
  });

  it("passes other failures on", async () => {
    await expect(
      gatewayWith({ kind: "unreachable" }).saveWorkerLimit(5),
    ).resolves.toEqual({ kind: "unreachable" });
  });
});
