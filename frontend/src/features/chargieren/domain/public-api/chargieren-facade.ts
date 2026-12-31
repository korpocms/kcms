import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createChargierenAssembly } from "../internal/assembly/chargieren-assembly";
import type {
  ChargierenDate,
  Choices,
  DateInput,
  DeleteOutcome,
  Host,
  SaveOutcome,
  Visit,
  Visits,
} from "../model/chargieren";

/** A Chargiertermin with its participants. */
export type ChargierenDateEntry = ChargierenDate;

/** Every field of a Chargiertermin as it is saved. */
export type DateInputEntry = DateInput;

/** An organization that hosts a Chargiertermin or could. */
export type HostEntry = Host;

/** The hosts and members a Chargiertermin can be given. */
export type ChoicesEntry = Choices;

/** A Chargiertermin as the page of its host lists it. */
export type VisitEntry = Visit;

/** Every Chargiertermin of a host, newest first. */
export type VisitsEntry = Visits;

/** How saving a Chargiertermin ended: saved, refused, or failed. */
export type DateSaveOutcome = SaveOutcome;

/** How deleting a Chargiertermin ended: deleted, refused, or failed. */
export type DateDeleteOutcome = DeleteOutcome;

/**
 * The public API of the Chargieren feature (PRD 016). The server checks
 * every permission; canManage only decides what a page offers.
 */
export type ChargierenFacade = {
  /**
   * The Chargiertermin with the slug, or null if there is none or the
   * user may not see it.
   */
  date(
    slug: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ChargierenDateEntry | null>>;
  /**
   * Creates a Chargiertermin when the ID is null, otherwise replaces
   * every field of the one with the ID.
   */
  save(id: string | null, date: DateInputEntry): Promise<DateSaveOutcome>;
  /** Deletes a Chargiertermin with its participants. */
  delete(id: string): Promise<DateDeleteOutcome>;
  /** What to choose from, for those who manage Chargiertermine. */
  choices(signal: AbortSignal): Promise<RequestResult<ChoicesEntry>>;
  /**
   * Every Chargiertermin the organization hosts, cancelled ones too,
   * newest first.
   */
  visits(
    hostId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<VisitsEntry>>;
};

export function createChargierenFacade(rpc: RpcClient): ChargierenFacade {
  const assembly = createChargierenAssembly(rpc);
  return {
    date: (slug, signal) => assembly.gateway().date(slug, signal),
    save: (id, date) => assembly.gateway().save(id, date),
    delete: (id) => assembly.gateway().delete(id),
    choices: (signal) => assembly.gateway().choices(signal),
    visits: (hostId, signal) => assembly.gateway().visits(hostId, signal),
  };
}
