import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createFilesApiGateway } from "./files-api-gateway";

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
  const upload = vi.fn(async () => result);
  const gateway = createFilesApiGateway({
    call,
    upload,
  } as unknown as RpcClient);
  return { gateway, call, upload };
}

const { signal } = new AbortController();
const file = new File(["x"], "Protokoll.pdf");
const progress = { onStart: () => {}, onProgress: () => {} };

/** Failures that are no refusal of any operation. */
const FAILURES: readonly RequestFailure[] = [
  { kind: "timeout" },
  { kind: "unreachable" },
  serverError(500),
  serverError(422, 99),
];

describe("reading a directory", () => {
  it("answers null for a missing one", async () => {
    const { gateway } = gatewayWith(serverError(422, 1));
    const missing = { kind: "success", data: null };
    await expect(gateway.list("d-1", signal)).resolves.toEqual(missing);
    await expect(gateway.directoryInfo("d-1", signal)).resolves.toEqual(
      missing,
    );
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      const { gateway } = gatewayWith(failure);
      await expect(gateway.list("d-1", signal)).resolves.toEqual(failure);
    }
  });
});

describe("uploading a file", () => {
  it("is never repeated and reports its progress", async () => {
    const { gateway, upload } = gatewayWith({ kind: "timeout" });
    await gateway.upload("d-1", file, "ask", progress);
    expect(upload).toHaveBeenCalledWith(
      "v1/files.upload",
      { directoryId: "d-1", onConflict: "ask" },
      file,
      { retries: 0, ...progress },
    );
  });

  it("turns the refusals into their reasons", async () => {
    for (const [error, reason] of [
      [serverError(413), "tooLarge"],
      [serverError(503), "maintenance"],
      [serverError(422, 1), "gone"],
      [serverError(422, 2), "invalidName"],
      [serverError(422, 4), "noSpace"],
      [serverError(422, 5), "backup"],
    ] as const) {
      await expect(
        gatewayWith(error).gateway.upload("d-1", file, "ask", progress),
      ).resolves.toEqual({ kind: "refused", reason });
    }
    await expect(
      gatewayWith(serverError(422, 3)).gateway.upload(
        "d-1",
        file,
        "ask",
        progress,
      ),
    ).resolves.toEqual({ kind: "nameTaken" });
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      await expect(
        gatewayWith(failure).gateway.upload("d-1", file, "ask", progress),
      ).resolves.toEqual(failure);
    }
  });
});

describe("changing entries", () => {
  it("turns the refusals into their reasons", async () => {
    for (const [error, reason] of [
      [serverError(503), "maintenance"],
      [serverError(403), "notPermitted"],
      [serverError(422, 1), "gone"],
      [serverError(422, 2), "invalidName"],
      [serverError(422, 5), "backup"],
      [serverError(422, 7), "intoOwnSubtree"],
    ] as const) {
      const { gateway } = gatewayWith(error);
      const refused = { kind: "refused", reason };
      await expect(gateway.rename("f-1", "a")).resolves.toEqual(refused);
      await expect(gateway.move(["f-1"], "d-1", "ask")).resolves.toEqual(
        refused,
      );
      await expect(gateway.delete(["f-1"])).resolves.toEqual(refused);
      // A refused preview is an answer, so it is the data of the read.
      await expect(
        gateway.previewMove(["f-1"], "d-1", signal),
      ).resolves.toEqual({ kind: "success", data: refused });
      await expect(gateway.previewDelete(["f-1"], signal)).resolves.toEqual({
        kind: "success",
        data: refused,
      });
    }
  });

  it("knows a taken name only where a name can be taken", async () => {
    const taken = serverError(422, 3);
    const { gateway } = gatewayWith(taken);
    await expect(gateway.rename("f-1", "a")).resolves.toEqual({
      kind: "nameTaken",
    });
    await expect(gateway.delete(["f-1"])).resolves.toEqual(taken);
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      const { gateway } = gatewayWith(failure);
      await expect(gateway.rename("f-1", "a")).resolves.toEqual(failure);
      await expect(gateway.previewDelete(["f-1"], signal)).resolves.toEqual(
        failure,
      );
    }
  });
});

describe("setting grants", () => {
  it("turns the refusals into their reasons", async () => {
    for (const [error, reason] of [
      [serverError(503), "maintenance"],
      [serverError(422, 6), "unknownGroup"],
      [serverError(422, 1), "gone"],
    ] as const) {
      await expect(
        gatewayWith(error).gateway.setGrants("d-1", []),
      ).resolves.toEqual({ kind: "refused", reason });
    }
  });
});

describe("saving the settings", () => {
  it("is rejected when they are out of range", async () => {
    await expect(
      gatewayWith(serverError(400)).gateway.saveSettings({
        activityRetentionMonths: 0,
      }),
    ).resolves.toEqual({ kind: "rejected" });
  });
});
