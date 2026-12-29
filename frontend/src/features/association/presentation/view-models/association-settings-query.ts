import { defineRead } from "../../../../core/query/public-api/read";
import type { AssociationFacade } from "../../domain/public-api/association-facade";

/**
 * The general settings, which the form and the favicon share, so they
 * load once.
 */
export const associationSettingsRead = (facade: AssociationFacade) =>
  defineRead({
    key: ["association", "settings"],
    run: (signal) => facade.settings(signal),
  });
