import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * How far the setup has come, as this browser sees it (ADR 025):
 * nobody holds a claim, someone else holds it, this browser holds it and
 * has reached a step, or the setup is finished.
 */
export type InstallationStep =
  | "unclaimed"
  | "claimed-by-other"
  | "claimed-by-you"
  | "database-configured"
  | "migrated"
  | "installed";

/**
 * The connection fields a development release suggests to the claimant.
 * It never contains the password.
 */
export type SuggestedDatabase = {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
};

/**
 * The state of the setup: its step, and for the claimant of a
 * development release the suggested database connection, otherwise null.
 */
export type InstallationStatus = {
  readonly step: InstallationStep;
  readonly suggestedDatabase: SuggestedDatabase | null;
};

/**
 * The connection to the database the installation uses.
 */
export type DatabaseSettings = {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
  readonly password: string;
};

/**
 * The first user, who becomes an administrator. The password has 12 to
 * 128 characters (ADR 030).
 */
export type AdministratorAccount = {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
};

/**
 * A step was refused because the setup is not where the step needs it:
 * the claim of this browser is gone, as someone else claimed the setup or
 * a new code was written, or the setup is at another step. Loading the
 * status again shows where it is.
 */
export type StepInterrupted =
  | { readonly kind: "claim-missing" }
  | { readonly kind: "wrong-state" };

/**
 * How entering the setup code ended. The results of all steps include the
 * failures of the request.
 */
export type ClaimResult =
  | { readonly kind: "claimed"; readonly status: InstallationStatus }
  | { readonly kind: "wrong-code" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | { readonly kind: "wrong-state" }
  | RequestFailure;

/**
 * How connecting the database ended.
 */
export type DatabaseResult =
  | { readonly kind: "configured"; readonly status: InstallationStatus }
  | { readonly kind: "connection-failed" }
  | { readonly kind: "privilege-missing" }
  | StepInterrupted
  | RequestFailure;

/**
 * How running the core migrations ended.
 */
export type MigrationResult =
  | { readonly kind: "migrated"; readonly status: InstallationStatus }
  | StepInterrupted
  | RequestFailure;

/**
 * How creating the first administrator ended: created, which finishes the
 * setup, or rejected because the server did not accept the data or a user
 * exists already.
 */
export type AdministratorResult =
  | { readonly kind: "created"; readonly status: InstallationStatus }
  | { readonly kind: "rejected" }
  | StepInterrupted
  | RequestFailure;
