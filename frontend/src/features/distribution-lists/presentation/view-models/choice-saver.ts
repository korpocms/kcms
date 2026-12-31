import type { ListChoiceOutcome } from "../../domain/public-api/distribution-lists-facade";

/** Whether the member wants to be on each Verteiler, by its ID. */
export type Wishes = ReadonlyMap<string, boolean>;

/**
 * Saves what a member wants one after the other, so that of several quick
 * clicks the last one also reaches the server last.
 */
export type ChoiceSaver = {
  /**
   * Notes what the member wants instead of an earlier wish for the same
   * Verteiler. True if the caller has to start run() for it, false if the
   * running one takes it along.
   */
  readonly want: (listId: string, on: boolean) => boolean;
  /** What the server has not confirmed yet. */
  readonly unconfirmed: () => Wishes;
  /**
   * Saves every wish, also those noted meanwhile, and gives the outcome of
   * the last one. The first that is not saved drops the others.
   */
  readonly run: (
    save: (listId: string, on: boolean) => Promise<ListChoiceOutcome>,
  ) => Promise<ListChoiceOutcome>;
};

export function createChoiceSaver(): ChoiceSaver {
  const wishes = new Map<string, boolean>();
  let isRunning = false;
  const saveAll = async (
    save: (listId: string, on: boolean) => Promise<ListChoiceOutcome>,
  ): Promise<ListChoiceOutcome> => {
    let outcome: ListChoiceOutcome = { kind: "unknown-list" };
    for (let next = first(wishes); next !== undefined; next = first(wishes)) {
      const [listId, on] = next;
      outcome = await save(listId, on);
      if (outcome.kind !== "saved") {
        wishes.clear();
      } else if (wishes.get(listId) === on) {
        wishes.delete(listId);
      }
    }
    return outcome;
  };
  return {
    want(listId, on) {
      wishes.set(listId, on);
      const starts = !isRunning;
      isRunning = true;
      return starts;
    },
    unconfirmed: () => new Map(wishes),
    async run(save) {
      try {
        return await saveAll(save);
      } finally {
        isRunning = false;
      }
    },
  };
}

function first(wishes: Wishes): readonly [string, boolean] | undefined {
  return wishes.entries().next().value;
}
