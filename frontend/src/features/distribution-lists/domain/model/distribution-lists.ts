import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The rule of a Verteiler for a status (PRD 014): always on it, on it
 * unless the member left, only if the member joined, only if added by
 * hand, or never.
 */
export type ListRule = "always" | "opt_out" | "opt_in" | "by_hand" | "never";

/** A Verteiler with how many current members are on it. */
export type ListSummary = {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  /** Whether it is missing from the members' profiles. */
  readonly hidden: boolean;
  readonly memberCount: number;
};

/** The rule of a Verteiler for one status. */
export type StatusRule = {
  readonly statusId: string;
  readonly name: string;
  readonly rule: ListRule;
};

/** A Verteiler with its rule for every status, in the configured order. */
export type ListDetails = {
  readonly list: ListSummary;
  readonly statusRules: readonly StatusRule[];
};

/** A Verteiler as it is saved; a status left out gets the rule "never". */
export type ListInput = {
  readonly name: string;
  readonly description: string | null;
  readonly hidden: boolean;
  readonly statusRules: readonly {
    readonly statusId: string;
    readonly rule: ListRule;
  }[];
};

/** Why the server refused to save a Verteiler. */
export type SaveRefusal = "unknown-list" | "name-empty" | "name-taken";

/** How saving a Verteiler ended: saved, refused, or failed. */
export type SaveOutcome =
  | { readonly kind: "saved"; readonly details: ListDetails }
  | { readonly kind: SaveRefusal }
  | RequestFailure;

/** How deleting a Verteiler ended: deleted, already gone, or failed. */
export type DeleteOutcome =
  | { readonly kind: "deleted" }
  | { readonly kind: "unknown-list" }
  | RequestFailure;
