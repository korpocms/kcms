import type { LegacyRpcClient } from "../../../../core/network/public-api/legacy-clients";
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
  /** The best results of every requested kind. */
  query(request: OmnisearchRequest): Promise<OmnisearchAnswer>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createOmnisearchFacade(rpc: LegacyRpcClient): OmnisearchFacade {
  const assembly = createOmnisearchAssembly(rpc);
  return {
    query: (request) => assembly.gateway().query(request),
  };
}
