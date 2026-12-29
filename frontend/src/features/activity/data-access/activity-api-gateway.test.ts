import { describe, expect, it, vi } from "vitest";
import type { DownloadedFile } from "../../../core/network/public-api/file-client";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createActivityApiGateway } from "./activity-api-gateway";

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

function exportWith(result: RequestResult<DownloadedFile>) {
  const download = vi.fn(async () => result);
  const gateway = createActivityApiGateway({} as RpcClient, { download });
  return {
    download,
    outcome: gateway.export({
      minLevel: "warning",
      channel: null,
      from: null,
      to: null,
      correlation: null,
    }),
  };
}

describe("the export of the log", () => {
  it("counts the entries and reads where a limit cut it", async () => {
    const blob = new Blob(['{"id":2}\n{"id":1}\n']);
    const { outcome, download } = exportWith({
      kind: "success",
      data: {
        blob,
        fileName: "kcms-log.jsonl",
        headers: new Headers({ "Kcms-Export-Cut-Off": "2026-12-18T14:05:00Z" }),
      },
    });
    await expect(outcome).resolves.toEqual({
      kind: "success",
      data: {
        blob,
        fileName: "kcms-log.jsonl",
        entries: 2,
        cutOffAt: new Date("2026-12-18T14:05:00Z"),
      },
    });
    expect(download).toHaveBeenCalledWith(
      "/content/activity/kcms-log-export.jsonl?minLevel=warning",
    );
  });

  it("passes failures on", async () => {
    for (const failure of [
      serverError(403),
      { kind: "unreachable" },
    ] as const satisfies readonly RequestFailure[]) {
      await expect(exportWith(failure).outcome).resolves.toEqual(failure);
    }
  });
});
