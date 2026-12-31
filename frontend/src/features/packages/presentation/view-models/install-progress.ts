import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  UpdateFailure,
  UpdateStanding,
} from "../../domain/public-api/packages-facade";

/** The stage of an installation that goes well. */
export type InstallStage = "preparing" | "paused" | "finished";

/** How far the installation of an update is, as the page follows it. */
export type InstallProgress =
  | { readonly kind: "idle" }
  | { readonly kind: "preparing" }
  | { readonly kind: "paused" }
  | { readonly kind: "finished"; readonly version: string }
  | { readonly kind: "failed"; readonly failure: UpdateFailure };

/** The installation that the page follows. */
export type InstallRun = {
  readonly version: string;
  /** When an earlier attempt failed, in milliseconds, or null if none did. */
  readonly failedBefore: number | null;
};

const SERVICE_UNAVAILABLE = 503;

/**
 * The progress after another answer. During the pause of the update the
 * server answers 503 with Retry-After (ADR 018). Without a clear answer,
 * such as while the server switches the version, the progress stays.
 */
export function nextProgress(
  previous: InstallProgress,
  answer: RequestResult<UpdateStanding>,
  run: InstallRun,
): InstallProgress {
  switch (answer.kind) {
    case "success":
      return progressOf(previous, answer.data, run);
    case "serverError":
      return answer.status === SERVICE_UNAVAILABLE &&
        answer.retryAfterSeconds !== null
        ? { kind: "paused" }
        : previous;
    case "timeout":
    case "unreachable":
    case "invalidResponse":
    case "cancelled":
      return previous;
  }
}

function progressOf(
  previous: InstallProgress,
  { installedVersion, overview }: UpdateStanding,
  run: InstallRun,
): InstallProgress {
  if (installedVersion === run.version) {
    return { kind: "finished", version: run.version };
  }
  const update = overview?.update ?? null;
  if (update === null || update.version !== run.version) {
    return { kind: "idle" };
  }
  switch (update.progress.state) {
    case "waiting":
    case "preparing":
      return { kind: "preparing" };
    case "failed": {
      const { failure } = update.progress;
      // The failure of an earlier attempt says nothing about this one.
      return run.failedBefore !== null &&
        failure.at.getTime() <= run.failedBefore
        ? previous
        : { kind: "failed", failure };
    }
    case "available":
    case "unsuitable":
      return { kind: "idle" };
  }
}
