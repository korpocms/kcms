import type {
  CircularComposition,
  CircularRecipients,
} from "../../domain/public-api/circulars-facade";

/**
 * What the writer chose under "Empfänger" (PRD 010). Each mode keeps its
 * choice while the other is shown; only the shown one counts.
 */
export type RecipientChoice = {
  readonly mode: "statuses" | "list";
  readonly statusIds: readonly string[];
  readonly listId: string | null;
};

/** The choice the page opens with. */
export const NO_RECIPIENTS: RecipientChoice = {
  mode: "statuses",
  statusIds: [],
  listId: null,
};

/**
 * Who the Rundbrief goes to by the shown mode, with the number of their
 * members, or none while nothing is chosen.
 */
export type ChosenRecipients =
  | { readonly kind: "none" }
  | {
      readonly kind: "statuses";
      readonly count: number;
      readonly statusNames: readonly string[];
      readonly recipients: CircularRecipients;
    }
  | {
      readonly kind: "list";
      readonly count: number;
      readonly listName: string;
      readonly recipients: CircularRecipients;
    };

/**
 * The chosen recipients among those there are. A status or Verteiler
 * deleted since it was chosen no longer counts.
 */
export function chosenRecipients(
  choice: RecipientChoice,
  composition: Pick<CircularComposition, "statuses" | "lists">,
): ChosenRecipients {
  switch (choice.mode) {
    case "statuses": {
      const statuses = composition.statuses.filter((status) =>
        choice.statusIds.includes(status.id),
      );
      return statuses.length === 0
        ? { kind: "none" }
        : {
            kind: "statuses",
            count: statuses.reduce(
              (sum, status) => sum + status.memberCount,
              0,
            ),
            statusNames: statuses.map((status) => status.name),
            recipients: {
              kind: "statuses",
              statusIds: statuses.map((status) => status.id),
            },
          };
    }
    case "list": {
      const list = composition.lists.find(
        (candidate) => candidate.id === choice.listId,
      );
      return list === undefined
        ? { kind: "none" }
        : {
            kind: "list",
            count: list.memberCount,
            listName: list.name,
            recipients: { kind: "list", listId: list.id },
          };
    }
  }
}
