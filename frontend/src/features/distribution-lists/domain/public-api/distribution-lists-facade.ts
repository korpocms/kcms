import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createDistributionListsAssembly } from "../internal/assembly/distribution-lists-assembly";
import type {
  DeleteOutcome,
  ListDetails,
  ListInput,
  ListRule,
  ListSummary,
  SaveOutcome,
  StatusRule,
} from "../model/distribution-lists";

/** The rule of a Verteiler for a status, from always to never on it. */
export type ListRuleEntry = ListRule;

/** A Verteiler with how many current members are on it. */
export type ListSummaryEntry = ListSummary;

/** The rule of a Verteiler for one status. */
export type StatusRuleEntry = StatusRule;

/** A Verteiler with its rule for every status. */
export type ListDetailsEntry = ListDetails;

/** A Verteiler as it is saved. */
export type ListInputEntry = ListInput;

/** How saving a Verteiler ended: saved, refused, or failed. */
export type ListSaveOutcome = SaveOutcome;

/** How deleting a Verteiler ended: deleted, already gone, or failed. */
export type ListDeleteOutcome = DeleteOutcome;

/**
 * The DistributionLists feature for the rest of the frontend (PRD 014):
 * the Verteiler and their rules.
 */
export type DistributionListsFacade = {
  /** Every Verteiler with its number of members, by name. */
  lists(
    signal: AbortSignal,
  ): Promise<RequestResult<readonly ListSummaryEntry[]>>;
  /** The Verteiler with its rules, or null if none has the ID. */
  list(
    id: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ListDetailsEntry | null>>;
  /**
   * Creates a Verteiler when the ID is null, otherwise replaces the fields
   * and rules of the one with the ID.
   */
  save(id: string | null, list: ListInputEntry): Promise<ListSaveOutcome>;
  /** Deletes the Verteiler with its rules and everyone's choices. */
  delete(id: string): Promise<ListDeleteOutcome>;
};

/**
 * Creates the facade on the API client of the installation.
 */
export function createDistributionListsFacade(
  rpc: RpcClient,
): DistributionListsFacade {
  const assembly = createDistributionListsAssembly(rpc);
  return {
    lists: (signal) => assembly.gateway().lists(signal),
    list: (id, signal) => assembly.gateway().list(id, signal),
    save: (id, list) => assembly.gateway().save(id, list),
    delete: (id) => assembly.gateway().delete(id),
  };
}
