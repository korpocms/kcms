import { defineRead } from "../../../../core/query/public-api/read";
import type { BierfamilieFacade } from "../../domain/public-api/bierfamilie-facade";

/**
 * Every read of the feature starts with this key: a new Leibbursch
 * changes the section of the Leibbursch too, so a save invalidates them
 * all.
 */
export const BIERFAMILIE_QUERY_KEY = ["bierfamilie"] as const;

/** The section and the Werdegang entries of a profile share this read. */
export function profileRead(facade: BierfamilieFacade, memberId: string) {
  return defineRead({
    key: [...BIERFAMILIE_QUERY_KEY, "profile", memberId],
    run: (signal) => facade.profile(memberId, signal),
  });
}

export function linksRead(facade: BierfamilieFacade, from: string, to: string) {
  return defineRead({
    key: [...BIERFAMILIE_QUERY_KEY, "links", from, to],
    run: (signal) => facade.links(from, to, signal),
  });
}

export function choicesRead(facade: BierfamilieFacade) {
  return defineRead({
    key: [...BIERFAMILIE_QUERY_KEY, "choices"],
    run: (signal) => facade.choices(signal),
  });
}

export function tasksRead(facade: BierfamilieFacade) {
  return defineRead({
    key: [...BIERFAMILIE_QUERY_KEY, "tasks"],
    run: (signal) => facade.tasks(signal),
  });
}
