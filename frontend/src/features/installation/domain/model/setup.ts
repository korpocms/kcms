import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * How far the setup has come, as this browser sees it (ADR 025):
 * nobody holds a claim, someone else holds it, this browser holds it and
 * has reached a step, or the setup is finished.
 */
export type SetupStep =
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
export type SetupStatus = {
  readonly step: SetupStep;
  readonly suggestedDatabase: SuggestedDatabase | null;
};

/**
 * The connection to the database the installation uses.
 */
export type DatabaseConnection = {
  readonly host: string;
  readonly port: number;
  readonly name: string;
  readonly user: string;
  readonly password: string;
};

/**
 * The first user, who becomes an administrator.
 */
export type FirstAdministrator = {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
};

/**
 * Why a step was refused because the setup is not where the step needs
 * it: the claim of this browser is gone, as someone else claimed the setup
 * or a new code was written, or the setup is at another step.
 */
export type SetupInterruption =
  | { readonly kind: "claim-missing" }
  | { readonly kind: "wrong-state" };

/**
 * How entering the setup code ended. The outcomes of all steps include
 * the failures of the request.
 */
export type ClaimOutcome =
  | { readonly kind: "claimed"; readonly status: SetupStatus }
  | { readonly kind: "wrong-code" }
  | { readonly kind: "throttled"; readonly retryAfterSeconds: number }
  | { readonly kind: "wrong-state" }
  | RequestFailure;

/**
 * How connecting the database ended.
 */
export type DatabaseOutcome =
  | { readonly kind: "configured"; readonly status: SetupStatus }
  | { readonly kind: "connection-failed" }
  | { readonly kind: "privilege-missing" }
  | SetupInterruption
  | RequestFailure;

/**
 * How running the core migrations ended.
 */
export type MigrationOutcome =
  | { readonly kind: "migrated"; readonly status: SetupStatus }
  | SetupInterruption
  | RequestFailure;

/**
 * How creating the first administrator ended. rejected means the server
 * did not accept the data, or a user exists already.
 */
export type AdministratorOutcome =
  | { readonly kind: "created"; readonly status: SetupStatus }
  | { readonly kind: "rejected" }
  | SetupInterruption
  | RequestFailure;
