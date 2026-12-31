import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type { CircularRecipients } from "../domain/model/circulars";
import { createCircularsApiGateway } from "./circulars-api-gateway";

const serverError = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

function send(
  result: RequestResult<unknown>,
  recipients: CircularRecipients = { kind: "statuses", statusIds: ["fux"] },
) {
  const uploadFiles = vi.fn(async () => result);
  const gateway = createCircularsApiGateway({
    uploadFiles,
  } as unknown as RpcClient);
  return {
    uploadFiles,
    outcome: gateway.send({
      subject: "Einladung",
      body: "Text",
      recipients,
      files: [],
    }),
  };
}

describe("sending a circular", () => {
  it("is never repeated", () => {
    expect(send({ kind: "timeout" }).uploadFiles).toHaveBeenCalledWith(
      "v1/circulars.send",
      expect.anything(),
      [],
      { retries: 0, timeoutSeconds: 120 },
    );
  });

  it("names exactly one kind of recipients", () => {
    const none = { statusIds: [], listId: null, memberIds: [] };
    for (const [recipients, expected] of [
      [
        { kind: "statuses", statusIds: ["fux"] },
        { ...none, statusIds: ["fux"] },
      ],
      [
        { kind: "list", listId: "bierkasse" },
        { ...none, listId: "bierkasse" },
      ],
      [
        { kind: "members", memberIds: ["anna"] },
        { ...none, memberIds: ["anna"] },
      ],
    ] as const) {
      expect(
        send({ kind: "timeout" }, recipients).uploadFiles,
      ).toHaveBeenCalledWith(
        "v1/circulars.send",
        { subject: "Einladung", body: "Text", ...expected },
        [],
        expect.anything(),
      );
    }
  });

  it("has an unknown outcome without an answer of the app", async () => {
    for (const failure of [
      { kind: "timeout" },
      { kind: "unreachable" },
      { kind: "invalidResponse" },
      serverError(502, null),
      serverError(504, null),
    ] as const) {
      await expect(send(failure).outcome).resolves.toEqual({
        kind: "outcomeUnknown",
      });
    }
  });

  it("turns the refusals into their reasons", async () => {
    await expect(send(serverError(422, 3)).outcome).resolves.toEqual({
      kind: "refused",
      reason: "no-recipients",
    });
    await expect(send(serverError(422, 8)).outcome).resolves.toEqual({
      kind: "refused",
      reason: "unknown-list",
    });
    await expect(send(serverError(413, null)).outcome).resolves.toEqual({
      kind: "refused",
      reason: "too-large",
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(422, 99), serverError(500, null)]) {
      await expect(send(failure).outcome).resolves.toEqual(failure);
    }
  });
});
