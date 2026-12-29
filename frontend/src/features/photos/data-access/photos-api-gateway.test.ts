import { afterEach, describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { TransferOptions } from "../../../core/network/public-api/request-options";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { preparePhoto } from "./photo-preparation";
import { createPhotosApiGateway } from "./photos-api-gateway";

// Preparing needs a canvas, which only a browser has.
vi.mock("./photo-preparation", () => ({
  preparePhoto: vi.fn(async (file: File) => ({ file, takenAt: null })),
}));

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
  const upload = vi.fn(
    async (
      _operation: string,
      _meta: object,
      _file: File,
      _options?: TransferOptions,
    ) => result,
  );
  const gateway = createPhotosApiGateway({
    call: async () => result,
    upload,
  } as unknown as RpcClient);
  return { gateway, upload };
}

const { signal } = new AbortController();
const file = new File(["x"], "IMG_1.jpg", { type: "image/jpeg" });
const progress = { onStart: () => {}, onProgress: () => {} };

const FAILURES: readonly RequestFailure[] = [
  { kind: "timeout" },
  { kind: "unreachable" },
  serverError(500),
  serverError(422, 99),
];

afterEach(() => {
  vi.clearAllMocks();
});

describe("reading an album", () => {
  it("answers null for a missing one", async () => {
    await expect(
      gatewayWith(serverError(422, 1)).gateway.album("e-1", signal),
    ).resolves.toEqual({ kind: "success", data: null });
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      await expect(
        gatewayWith(failure).gateway.album("e-1", signal),
      ).resolves.toEqual(failure);
    }
  });
});

describe("uploading a photo", () => {
  it("is never repeated and reports the share sent", async () => {
    const { gateway, upload } = gatewayWith({ kind: "timeout" });
    const onProgress = vi.fn();
    await gateway.upload("e-1", file, { ...progress, onProgress });
    const options = upload.mock.calls[0]?.[3];
    expect(options?.retries).toBe(0);
    expect(options?.onStart).toBe(progress.onStart);
    options?.onProgress?.(1, 4);
    expect(onProgress).toHaveBeenCalledWith(0.25);
  });

  it("does not send an image the browser cannot read", async () => {
    vi.mocked(preparePhoto).mockResolvedValueOnce(null);
    const { gateway, upload } = gatewayWith({ kind: "timeout" });
    await expect(gateway.upload("e-1", file, progress)).resolves.toEqual({
      kind: "unreadable",
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it("turns the refusals into their reasons", async () => {
    for (const [error, kind] of [
      [serverError(413), "tooLarge"],
      [serverError(422, 1), "unknownEvent"],
      [serverError(422, 3), "unsupported"],
      [serverError(422, 4), "tooLarge"],
      [serverError(422, 5), "unavailable"],
    ] as const) {
      await expect(
        gatewayWith(error).gateway.upload("e-1", file, progress),
      ).resolves.toEqual({ kind });
    }
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      await expect(
        gatewayWith(failure).gateway.upload("e-1", file, progress),
      ).resolves.toEqual(failure);
    }
  });
});

describe("changing photos", () => {
  it("knows an event and a photo that are gone", async () => {
    for (const [error, kind] of [
      [serverError(422, 1), "unknownEvent"],
      [serverError(422, 2), "unknownPhoto"],
    ] as const) {
      const { gateway } = gatewayWith(error);
      await expect(gateway.delete("e-1", ["p-1"])).resolves.toEqual({ kind });
      await expect(
        gateway.setVisibility("e-1", ["p-1"], true),
      ).resolves.toEqual({ kind });
    }
  });

  it("passes failures on", async () => {
    for (const failure of FAILURES) {
      await expect(
        gatewayWith(failure).gateway.delete("e-1", ["p-1"]),
      ).resolves.toEqual(failure);
    }
  });
});
