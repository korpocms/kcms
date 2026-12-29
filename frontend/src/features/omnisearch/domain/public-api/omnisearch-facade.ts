import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createOmnisearchAssembly } from "../internal/assembly/omnisearch-assembly";
import type {
  KindResults,
  OmnisearchAnswer,
  OmnisearchCriteria,
  OmnisearchKind,
  OmnisearchRequest,
  OmnisearchResult,
  ResultDetail,
  ResultTarget,
} from "../model/omnisearch";

export type {
  KindResults,
  OmnisearchAnswer,
  OmnisearchCriteria,
  OmnisearchKind,
  OmnisearchRequest,
  OmnisearchResult,
  ResultDetail,
  ResultTarget,
};

/**
 * The Omnisearch feature for the rest of the frontend: the global search
 * over members, semesters, Chargen und Ämter, and files (PRD 011,
 * ADR 043). A plain object; app/composition creates it and passes it on
 * through OmnisearchFacadeProvider. Any session may search; each kind
 * holds only what the caller may see.
 */
export type OmnisearchFacade = {
  /** The best results of every requested kind, until signal cancels it. */
  query(
    request: OmnisearchRequest,
    signal: AbortSignal,
  ): Promise<RequestResult<OmnisearchAnswer>>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createOmnisearchFacade(rpc: RpcClient): OmnisearchFacade {
  const assembly = createOmnisearchAssembly(rpc);
  return {
    query: (request, signal) => assembly.gateway().query(request, signal),
  };
}
