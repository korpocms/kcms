import type { RpcClient } from "../../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import { createChargierenAssembly } from "../internal/assembly/chargieren-assembly";
import type {
  ChargierenDate,
  Choices,
  DateInput,
  DateList,
  DayRange,
  DeleteOutcome,
  Host,
  ListedDate,
  Participant,
  ParticipationOutcome,
  SaveOutcome,
  Visit,
  Visits,
} from "../model/chargieren";

/** A Chargiertermin with its participants. */
export type ChargierenDateEntry = ChargierenDate;

/** The days a list covers, without its end. */
export type DayRangeEntry = DayRange;

/** A Chargiertermin in a list. */
export type ListedDateEntry = ListedDate;

/** The Chargiertermine of a range of days. */
export type DateListEntry = DateList;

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

/** A member who takes part in a Chargiertermin or could. */
export type ParticipantEntry = Participant;

/** How changing who takes part ended: changed, refused, or failed. */
export type DateParticipationOutcome = ParticipationOutcome;

/** How saving a Chargiertermin ended: saved, refused, or failed. */
export type DateSaveOutcome = SaveOutcome;

/** How deleting a Chargiertermin ended: deleted, refused, or failed. */
export type DateDeleteOutcome = DeleteOutcome;

/**
 * The public API of the Chargieren feature (PRD 016). The server checks
 * every permission; canManage only decides what a page offers.
 */
export type ChargierenFacade = {
  /** The Chargiertermine of a range of days, at most 400. */
  list(
    range: DayRangeEntry,
    signal: AbortSignal,
  ): Promise<RequestResult<DateListEntry>>;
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
  /** Adds the user's own member to those who take part. */
  signUp(id: string): Promise<DateParticipationOutcome>;
  /** Removes the user's own member from those who take part. */
  signOff(id: string): Promise<DateParticipationOutcome>;
  /** Adds the members to those who take part, all or none. */
  addParticipants(
    id: string,
    memberIds: readonly string[],
  ): Promise<DateParticipationOutcome>;
  /** Removes the member from those who take part. */
  removeParticipant(
    id: string,
    memberId: string,
  ): Promise<DateParticipationOutcome>;
};

export function createChargierenFacade(rpc: RpcClient): ChargierenFacade {
  const assembly = createChargierenAssembly(rpc);
  return {
    list: (range, signal) => assembly.gateway().list(range, signal),
    date: (slug, signal) => assembly.gateway().date(slug, signal),
    save: (id, date) => assembly.gateway().save(id, date),
    delete: (id) => assembly.gateway().delete(id),
    choices: (signal) => assembly.gateway().choices(signal),
    visits: (hostId, signal) => assembly.gateway().visits(hostId, signal),
    signUp: (id) => assembly.gateway().signUp(id),
    signOff: (id) => assembly.gateway().signOff(id),
    addParticipants: (id, memberIds) =>
      assembly.gateway().addParticipants(id, memberIds),
    removeParticipant: (id, memberId) =>
      assembly.gateway().removeParticipant(id, memberId),
  };
}
