import type { RequestFailure } from "../../../../core/result/public-api/request-result";

/**
 * The upper bounds of the duration buckets of the health figures in
 * milliseconds, ascending; a last bucket holds every longer request
 * (ADR 045).
 */
export const HEALTH_BUCKET_BOUNDS_MS: readonly number[] = [
  25, 50, 100, 200, 300, 500, 1000, 2000, 5000,
];

/** The fewest and the most PHP workers a worker limit can name. */
export const WORKER_LIMIT_MIN = 1;
export const WORKER_LIMIT_MAX = 64;

/**
 * The requests of an hour per HTTP status class.
 */
export type HealthStatusCounts = {
  readonly s2xx: number;
  readonly s3xx: number;
  readonly s4xx: number;
  readonly s5xx: number;
};

/**
 * The figures of one hour with requests, summed over all operations.
 */
export type HealthHour = {
  /** The start of the hour. */
  readonly hour: Date;
  readonly requests: number;
  readonly status: HealthStatusCounts;
  /** The requests per bucket of HEALTH_BUCKET_BOUNDS_MS and the top one. */
  readonly buckets: readonly number[];
  readonly durationSumMs: number;
  /** The most requests at the same time, or null while not checked yet. */
  readonly parallelPeak: number | null;
};

/**
 * The requests and the p95 of one operation in one hour with requests.
 */
export type HealthOperationHour = {
  readonly hour: Date;
  readonly requests: number;
  readonly p95Ms: number;
};

/**
 * The figures of one operation over the range, such as
 * v1/omnisearch.query, content:files, feed, or page.
 */
export type HealthOperation = {
  readonly key: string;
  /** The p95 budget, or null for an operation without one. */
  readonly budgetMs: number | null;
  readonly requests: number;
  readonly serverErrors: number;
  readonly p50Ms: number;
  readonly p95Ms: number;
  readonly maxMs: number;
  readonly databaseAvgMs: number;
  /** The average time per request outside the database. */
  readonly phpAvgMs: number;
  readonly queriesAvg: number;
  /** The hours with requests of this operation, in time order. */
  readonly hours: readonly HealthOperationHour[];
};

/**
 * Neighbouring judged hours of a check with the same result; to is the
 * end of the last hour.
 */
export type HealthCheckRun = {
  readonly from: Date;
  readonly to: Date;
  readonly state: "passed" | "failed";
};

/**
 * The results of one check per hour: server errors under 1 %, the p95 of
 * an operation within its budget, or the peak of parallel requests
 * within the worker limit.
 */
export type HealthCheck = {
  readonly check: "serverErrors" | "budget" | "workerLimit";
  /** The operation of a budget check; null for the other checks. */
  readonly operation: string | null;
  readonly runs: readonly HealthCheckRun[];
};

/**
 * A request that took longer than its budget.
 */
export type HealthSlowRequest = {
  readonly time: Date;
  readonly operation: string;
  readonly durationMs: number;
  readonly databaseMs: number;
  readonly queries: number;
  readonly status: number;
  /** For the technical log; null for users who may not read it. */
  readonly correlation: string | null;
};

/**
 * The health figures of a range of whole UTC hours (ADR 045). Only hours
 * with requests are listed.
 */
export type HealthReport = {
  readonly totals: readonly HealthHour[];
  /** The most requests first. */
  readonly operations: readonly HealthOperation[];
  readonly checks: readonly HealthCheck[];
  readonly workerLimit: number | null;
  /** The slowest first. */
  readonly slowest: readonly HealthSlowRequest[];
};

/**
 * How saving the worker limit ended: saved, refused as out of
 * range, or a failed request.
 */
export type WorkerLimitSaveOutcome =
  | { readonly kind: "saved"; readonly workerLimit: number | null }
  | { readonly kind: "rejected" }
  | RequestFailure;
