import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  ChoiceOutcome,
  DeleteOutcome,
  EntryOutcome,
  ListDetails,
  ListInput,
  ListSummary,
  ListsProfileOutcome,
  SaveOutcome,
} from "../model/distribution-lists";

/**
 * The DistributionLists operations of the API, which the data access layer
 * implements.
 */
export type DistributionListsGateway = {
  /** Every Verteiler with its number of members, by name. */
  lists(signal: AbortSignal): Promise<RequestResult<readonly ListSummary[]>>;
  /** The Verteiler with its rules and members, or null if none has the ID. */
  list(
    id: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ListDetails | null>>;
  /**
   * Creates a Verteiler when the ID is null, otherwise replaces the fields
   * and rules of the one with the ID.
   */
  save(id: string | null, list: ListInput): Promise<SaveOutcome>;
  /** Deletes the Verteiler with its rules and everyone's choices. */
  delete(id: string): Promise<DeleteOutcome>;
  /** Adds the member by hand, if their rule allows it. */
  addEntry(listId: string, memberId: string): Promise<EntryOutcome>;
  /** Removes the member who was added by hand. */
  removeEntry(listId: string, memberId: string): Promise<EntryOutcome>;
  /** The Verteiler on the member's profile, hidden without permission. */
  profile(
    memberId: string,
    signal: AbortSignal,
  ): Promise<RequestResult<ListsProfileOutcome>>;
  /** The caller's own member joins or leaves the Verteiler. */
  saveChoice(
    memberId: string,
    listId: string,
    on: boolean,
  ): Promise<ChoiceOutcome>;
};
