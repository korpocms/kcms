import type { RequestResult } from "../../result/public-api/request-result";
import { ApiProblem, ApiUnreachable } from "./api-problem";
import type { DownloadedFile, FileClient } from "./file-client";
import type { CallOptions, TransferOptions } from "./request-options";
import type { RpcClient } from "./rpc-client";

/**
 * The RPC client for features that still expect failures as exceptions:
 * rejects with ApiProblem for an error response and with ApiUnreachable
 * for every other failure. Goes away once every feature takes the results
 * of RpcClient (ADR 037).
 */
export type LegacyRpcClient = {
  call<Response>(
    operation: string,
    body: object,
    options?: CallOptions,
  ): Promise<Response>;
  upload<Response>(
    operation: string,
    meta: object,
    file: File,
    options?: TransferOptions,
  ): Promise<Response>;
  uploadFiles<Response>(
    operation: string,
    meta: object,
    files: readonly File[],
    options?: TransferOptions,
  ): Promise<Response>;
};

/** The file client that rejects like LegacyRpcClient. */
export type LegacyFileClient = {
  download(path: string, options?: TransferOptions): Promise<DownloadedFile>;
};

export function createLegacyRpcClient(rpc: RpcClient): LegacyRpcClient {
  return {
    async call<Response>(
      operation: string,
      body: object,
      options?: CallOptions,
    ): Promise<Response> {
      return dataOrThrow(
        operation,
        await rpc.call<Response>(operation, body, options),
      );
    },
    async upload<Response>(
      operation: string,
      meta: object,
      file: File,
      options?: TransferOptions,
    ): Promise<Response> {
      return dataOrThrow(
        operation,
        await rpc.upload<Response>(operation, meta, file, options),
      );
    },
    async uploadFiles<Response>(
      operation: string,
      meta: object,
      files: readonly File[],
      options?: TransferOptions,
    ): Promise<Response> {
      return dataOrThrow(
        operation,
        await rpc.uploadFiles<Response>(operation, meta, files, options),
      );
    },
  };
}

export function createLegacyFileClient(files: FileClient): LegacyFileClient {
  return {
    async download(
      path: string,
      options?: TransferOptions,
    ): Promise<DownloadedFile> {
      return dataOrThrow(path, await files.download(path, options));
    },
  };
}

function dataOrThrow<Data>(target: string, result: RequestResult<Data>): Data {
  switch (result.kind) {
    case "success":
      return result.data;
    case "serverError":
      throw new ApiProblem(result);
    case "timeout":
      throw new ApiUnreachable(`${target} was not answered in time`);
    case "unreachable":
      throw new ApiUnreachable(`${target} could not be sent`);
    case "invalidResponse":
      throw new ApiUnreachable(`${target} answered without JSON`);
    case "cancelled":
      throw new ApiUnreachable(`${target} was cancelled`);
  }
}
