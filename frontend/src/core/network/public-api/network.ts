import { getFile } from "../internal/get-file";
import { createPerformRequest } from "../internal/perform-request";
import { postJson } from "../internal/post-json";
import { postMultipart } from "../internal/post-multipart";
import { createRequestQueue } from "../internal/request-queue";
import { createFileClient, type FileClient } from "./file-client";
import { createRpcClient, type RpcClient } from "./rpc-client";

/**
 * The network access of the app: all requests share one queue, so the app
 * takes only a few of the host's PHP processes at once (ADR 051).
 */
export type Network = {
  readonly rpc: RpcClient;
  readonly files: FileClient;
  /** Sets how many requests run at once, as the backend says. */
  readonly setParallelRequests: (count: number) => void;
  readonly transferNotice: TransferNotice;
};

/**
 * Whether to tell the user that an upload or a download slows the app
 * down: it holds a slot while a request the user is waiting for, of
 * priority Default or higher, has waited over a second.
 */
export type TransferNotice = {
  /** Calls listener on every change until the returned function runs. */
  subscribe(listener: () => void): () => void;
  isShown(): boolean;
};

/** Until the backend says how many requests the host can take. */
const INITIAL_PARALLEL_REQUESTS = 2;

/** random spreads retries over time; replaced in tests. */
export function createNetwork(random: () => number = Math.random): Network {
  const queue = createRequestQueue(INITIAL_PARALLEL_REQUESTS);
  const perform = createPerformRequest(queue, random);
  return {
    rpc: createRpcClient(perform, postJson, postMultipart),
    files: createFileClient(perform, getFile),
    setParallelRequests: queue.setLimit,
    transferNotice: {
      subscribe: queue.subscribe,
      isShown: queue.isBlockedByTransfer,
    },
  };
}
