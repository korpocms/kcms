import { defineRead } from "../../../../core/query/public-api/read";
import type { PackagesFacade } from "../../domain/public-api/packages-facade";

/** The state of the updates. */
export const updatesRead = (facade: PackagesFacade) =>
  defineRead({
    key: ["packages", "updates"],
    run: (signal) => facade.updates(signal),
  });
