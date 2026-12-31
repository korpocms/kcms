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

/** The rule for a position, which only ever adds people. */
export type PositionListRule = Exclude<ListRule, "never">;

/** The rule of a Verteiler for whoever holds a position today. */
export type PositionRule = {
  readonly positionId: string;
  readonly name: string;
  readonly rule: PositionListRule;
};

/** A position a Verteiler can be given a rule for. */
export type PositionChoice = {
  readonly id: string;
  readonly name: string;
};

/**
 * A current member on a Verteiler and why: by the rule of the status or
 * position named by subjectName, by own choice, or added by hand.
 */
export type ListMember = {
  readonly memberRef: string;
  readonly name: string;
  readonly statusName: string | null;
  readonly reason: "status" | "position" | "own_choice" | "by_hand";
  readonly subjectName: string | null;
};

/**
 * A Verteiler with its rule for every status, in the configured order, the
 * positions that have a rule, those that can have one, and its members by
 * last and first name.
 */
export type ListDetails = {
  readonly list: ListSummary;
  readonly statusRules: readonly StatusRule[];
  readonly positionRules: readonly PositionRule[];
  readonly positions: readonly PositionChoice[];
  readonly members: readonly ListMember[];
};

/**
 * A Verteiler as it is saved. It replaces all rules: a status left out
 * gets the rule "never", a position left out has none.
 */
export type ListInput = {
  readonly name: string;
  readonly description: string | null;
  readonly hidden: boolean;
  readonly statusRules: readonly {
    readonly statusId: string;
    readonly rule: ListRule;
  }[];
  readonly positionRules: readonly {
    readonly positionId: string;
    readonly rule: PositionListRule;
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
