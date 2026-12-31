import { defineRead } from "../../../../core/query/public-api/read";
import type { ChargierenFacade } from "../../domain/public-api/chargieren-facade";

/**
 * Every read of Chargiertermine starts with this key, so a change can
 * invalidate them all at once.
 */
export const CHARGIEREN_KEY = ["chargieren"] as const;

export const dateRead = (facade: ChargierenFacade, slug: string) =>
  defineRead({
    key: [...CHARGIEREN_KEY, "date", slug],
    run: (signal) => facade.date(slug, signal),
  });

export const visitsRead = (facade: ChargierenFacade, hostId: string) =>
  defineRead({
    key: [...CHARGIEREN_KEY, "visits", hostId],
    run: (signal) => facade.visits(hostId, signal),
  });

/** Outside CHARGIEREN_KEY: no Chargiertermin changes the choices. */
export const choicesRead = (facade: ChargierenFacade) =>
  defineRead({
    key: ["chargieren-choices"],
    run: (signal) => facade.choices(signal),
  });
