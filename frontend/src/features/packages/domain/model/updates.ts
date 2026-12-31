import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * Whether a found update starts by itself or waits for an administrator.
 */
export type UpdateMode = "automatic" | "manual";

/** The steps of an update that can fail, in their order (ADR 018). */
export type UpdateStep =
  | "download"
  | "extract"
  | "check"
  | "place"
  | "pause"
  | "snapshot"
  | "migrate"
  | "activate"
  | "verify";

/**
 * The last failed attempt of an update.
 */
export type UpdateFailure = {
  readonly step: UpdateStep;
  /** The technical text, in English. */
  readonly detail: string;
  readonly at: Date;
  /** When KCMS tries again by itself, or null if it does not. */
  readonly retryAt: Date | null;
};

/**
 * Where an update stands: available, requested but not started, under
 * way, failed, or in need of another PHP version than the server runs.
 */
export type UpdateProgress =
  | { readonly state: "available" }
  | { readonly state: "waiting" }
  | { readonly state: "preparing" }
  | { readonly state: "failed"; readonly failure: UpdateFailure }
  /** requiredPhp is a version constraint, such as >=8.6. */
  | { readonly state: "unsuitable"; readonly requiredPhp: string };

/**
 * The update to a newer version of KCMS.
 */
export type Update = {
  readonly id: string;
  readonly version: string;
  /** The page that lists the changes since the installed version. */
  readonly changesUrl: string;
  readonly progress: UpdateProgress;
};

/**
 * The state of the updates of KCMS.
 */
export type UpdatesOverview = {
  /** The version, or DEVELOPMENT_VERSION for the development release. */
  readonly installedVersion: string;
  readonly mode: UpdateMode;
  /** The last check for updates, or null before the first one. */
  readonly lastCheck: { readonly at: Date; readonly failed: boolean } | null;
  readonly lastCompleted: {
    readonly version: string;
    readonly at: Date;
  } | null;
  /** null while no newer version is known. */
  readonly update: Update | null;
};

/**
 * Where the installation of an update stands. The answer may come from the
 * new version already, whose other fields this one may not understand, so
 * overview is null once the version asked for is installed.
 */
export type UpdateStanding = {
  readonly installedVersion: string;
  readonly overview: UpdatesOverview | null;
};

/** What looking for updates came to; busy while other work runs. */
export type UpdatesCheckOutcome =
  | { readonly kind: "checked"; readonly overview: UpdatesOverview }
  | { readonly kind: "busy" }
  | RequestFailure;

/**
 * What asking to install an update came to: it is requested, or refused,
 * because another version took its place, an update runs already, or the
 * server does not run the PHP version it needs.
 */
export type InstallOutcome =
  | { readonly kind: "requested" }
  | { readonly kind: "superseded" }
  | { readonly kind: "alreadyRunning" }
  | { readonly kind: "unsuitable" }
  | RequestFailure;

/** What choosing the update mode came to. */
export type ModeSaveOutcome = { readonly kind: "saved" } | RequestFailure;

/** What the development release, which gets no updates, names itself. */
export const DEVELOPMENT_VERSION = "development";
