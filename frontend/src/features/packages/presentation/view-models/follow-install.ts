import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { UpdateStanding } from "../../domain/public-api/packages-facade";
import {
  type InstallProgress,
  type InstallRun,
  nextProgress,
} from "./install-progress";

const INTERVAL_MILLISECONDS = 2000;

/**
 * Follows the installation of an update to its end: asks about every two
 * seconds where it stands, and triggers its next steps, one trigger at a
 * time, as nothing else may do so (ADR 018). onAnswer gets the progress
 * after each answer. The returned function stops it; the update itself
 * goes on without the page.
 */
export function followInstall(options: {
  readonly run: InstallRun;
  readonly standing: (
    signal: AbortSignal,
  ) => Promise<RequestResult<UpdateStanding>>;
  readonly advance: () => Promise<unknown>;
  readonly onAnswer: (
    progress: InstallProgress,
    answer: RequestResult<UpdateStanding>,
  ) => void;
}): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let progress: InstallProgress = { kind: "preparing" };
  void repeat(signal, async () => {
    const answer = await options.standing(signal);
    if (signal.aborted) {
      return;
    }
    progress = nextProgress(progress, answer, options.run);
    if (progress.kind !== "preparing" && progress.kind !== "paused") {
      controller.abort();
    }
    options.onAnswer(progress, answer);
  });
  void repeat(signal, options.advance);
  return () => controller.abort();
}

/** Runs step again and again, with a break after each, until signal aborts. */
async function repeat(
  signal: AbortSignal,
  step: () => Promise<unknown>,
): Promise<void> {
  while (!signal.aborted) {
    await step();
    await breakUntil(signal);
  }
}

function breakUntil(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const end = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", end);
      resolve();
    };
    const timer = setTimeout(end, INTERVAL_MILLISECONDS);
    signal.addEventListener("abort", end);
  });
}
