import { useEffect, useState } from "react";
import { useReadCache } from "../../../../core/query/public-api/read-cache";
import type {
  PackagesFacade,
  Update,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import { followInstall } from "./follow-install";
import type { InstallRun, InstallStage } from "./install-progress";
import type { Installation } from "./updates-page";
import { updatesRead } from "./updates-query";

/** How long the page shows that the update is done before it reloads. */
const RELOAD_DELAY_MILLISECONDS = 1500;

type Followed = InstallRun & { readonly changesUrl: string };

/**
 * The installation that this page started, or that already runs according
 * to overview, or null while there is none. It is followed to its end,
 * whatever overview says meanwhile, as that may come from the new version
 * already. Each answer renews the cached state of the updates. Once the
 * new version answers, reload loads the app of that version.
 */
export function useInstallProgress(options: {
  readonly facade: PackagesFacade;
  readonly overview: UpdatesOverview | undefined;
  /** Runs the background work that is due, with the steps of the update. */
  readonly advance: () => Promise<unknown>;
  readonly reload: () => void;
}): {
  readonly installation: Installation | null;
  /** Follows the update, which the server was asked to install. */
  readonly follow: (update: Update) => void;
} {
  const { facade, overview, advance, reload } = options;
  const cache = useReadCache();
  const [followed, setFollowed] = useState<Followed | null>(null);
  const [stage, setStage] = useState<InstallStage>("preparing");
  const running = runningOf(overview);
  if (followed === null && running !== null) {
    setFollowed(running);
  }

  useEffect(() => {
    if (followed === null) {
      return;
    }
    return followInstall({
      run: followed,
      standing: (signal) => facade.standing(followed.version, signal),
      advance,
      onAnswer: (progress, answer) => {
        if (answer.kind === "success" && answer.data.overview !== null) {
          cache.set(updatesRead(facade), answer.data.overview);
        }
        switch (progress.kind) {
          case "preparing":
          case "paused":
          case "finished":
            setStage(progress.kind);
            return;
          case "idle":
          case "failed":
            // The state of the updates, just renewed, tells the rest.
            setFollowed(null);
            setStage("preparing");
        }
      },
    });
  }, [facade, advance, cache, followed]);

  useEffect(() => {
    if (stage !== "finished") {
      return;
    }
    const timer = setTimeout(reload, RELOAD_DELAY_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [stage, reload]);

  return {
    installation:
      followed === null
        ? null
        : {
            stage,
            version: followed.version,
            changesUrl: followed.changesUrl,
          },
    follow: (update) =>
      setFollowed({
        version: update.version,
        changesUrl: update.changesUrl,
        failedBefore:
          update.progress.state === "failed"
            ? update.progress.failure.at.getTime()
            : null,
      }),
  };
}

/**
 * The update that runs already. One whose version is installed is not
 * followed: the page would reload without end.
 */
function runningOf(overview: UpdatesOverview | undefined): Followed | null {
  const update = overview?.update ?? null;
  if (update === null || update.version === overview?.installedVersion) {
    return null;
  }
  const { version, changesUrl, progress } = update;
  return progress.state === "waiting" || progress.state === "preparing"
    ? { version, changesUrl, failedBefore: null }
    : null;
}
