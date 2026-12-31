import {
  DEVELOPMENT_VERSION,
  type Update,
  type UpdateStep,
  type UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import type { InstallStage } from "./install-progress";
import type {
  FailureReason,
  PhpNeed,
  UpdatesPage,
  UpdatesStatus,
} from "../views/updates-view";

/** "At least this version", such as >=8.6. */
const MINIMUM = /^>=\s*(\d+(?:\.\d+)*)$/;

/** An installation that the page follows. */
export type Installation = {
  readonly stage: InstallStage;
  readonly version: string;
  readonly changesUrl: string;
};

/**
 * What the Updates page shows of the state of the updates, and of the
 * installation it follows.
 */
export function updatesPageOf(
  overview: UpdatesOverview,
  installation: Installation | null = null,
): UpdatesPage {
  const { installedVersion, mode, lastCheck, lastCompleted } = overview;
  return {
    status:
      installation === null
        ? statusOf(overview)
        : { kind: "installing", ...installation },
    installed:
      installedVersion === DEVELOPMENT_VERSION
        ? { kind: "development" }
        : { kind: "release", version: installedVersion },
    mode,
    lastCheck:
      lastCheck === null
        ? { kind: "never" }
        : {
            kind: lastCheck.failed ? "failed" : "succeeded",
            at: lastCheck.at,
          },
    lastCompleted:
      lastCompleted === null
        ? { kind: "none" }
        : { kind: "completed", ...lastCompleted },
  };
}

/**
 * KCMS counts as up to date only after a check that succeeded.
 */
function statusOf(overview: UpdatesOverview): UpdatesStatus {
  if (overview.installedVersion === DEVELOPMENT_VERSION) {
    return { kind: "development" };
  }
  if (overview.update !== null) {
    return updateStatusOf(overview.update, overview.mode);
  }
  if (overview.lastCheck === null) {
    return { kind: "neverChecked" };
  }
  return { kind: overview.lastCheck.failed ? "checkFailed" : "upToDate" };
}

function updateStatusOf(
  update: Update,
  mode: UpdatesOverview["mode"],
): UpdatesStatus {
  const { version, changesUrl, progress } = update;
  switch (progress.state) {
    case "available":
      return { kind: "available", version, changesUrl, mode };
    case "waiting":
    case "preparing":
      return { kind: "installing", stage: "preparing", version, changesUrl };
    case "failed": {
      const { step, detail, at, retryAt } = progress.failure;
      return {
        kind: "failed",
        version,
        changesUrl,
        reason: failureReasonOf(step),
        detail,
        at,
        retry:
          retryAt === null ? { kind: "none" } : { kind: "at", time: retryAt },
      };
    }
    case "unsuitable":
      return {
        kind: "unsuitable",
        version,
        changesUrl,
        php: phpNeedOf(progress.requiredPhp),
      };
  }
}

/** The group of steps whose failure the page explains with one sentence. */
export function failureReasonOf(step: UpdateStep): FailureReason {
  switch (step) {
    case "download":
    case "extract":
      return "download";
    case "check":
      return "check";
    case "place":
    case "pause":
    case "snapshot":
      return "prepare";
    case "migrate":
      return "migrate";
    case "activate":
    case "verify":
      return "activate";
  }
}

/** The PHP version a constraint asks for; other constraints stay as given. */
export function phpNeedOf(constraint: string): PhpNeed {
  const minimum = MINIMUM.exec(constraint.trim())?.[1];
  return minimum === undefined
    ? { kind: "constraint", constraint }
    : { kind: "minimum", version: minimum };
}
