import type {
  UpdateMode,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import type { ModeEffect } from "../views/updates-view";

/**
 * What saving the chosen mode does to the update that waits: a change to
 * automatic installs it, or tries it again if it failed. Whether KCMS gave
 * up on a failed one is unknown in manual mode, so the page says both.
 */
export function modeEffectOf(
  overview: UpdatesOverview,
  chosen: UpdateMode,
): ModeEffect {
  const { mode, update } = overview;
  if (chosen === mode || chosen === "manual" || update === null) {
    return { kind: "none" };
  }
  switch (update.progress.state) {
    case "available":
      return { kind: "installs", version: update.version };
    case "failed":
      return { kind: "retries", version: update.version };
    case "waiting":
    case "preparing":
    case "unsuitable":
      return { kind: "none" };
  }
}
