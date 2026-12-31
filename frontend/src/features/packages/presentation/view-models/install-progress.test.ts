import { describe, expect, it } from "vitest";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type {
  UpdateProgress,
  UpdateStanding,
} from "../../domain/public-api/packages-facade";
import { type InstallProgress, nextProgress } from "./install-progress";

const RUN = { version: "1.5.0", failedBefore: null };
const PREPARING: InstallProgress = { kind: "preparing" };
const PAUSED: InstallProgress = { kind: "paused" };

const failedAt = (time: string) =>
  ({
    state: "failed",
    failure: {
      step: "migrate",
      detail: "migrate: No.",
      at: new Date(time),
      retryAt: null,
    },
  }) as const satisfies UpdateProgress;

const standing = (
  progress: UpdateProgress,
  version = "1.5.0",
): RequestResult<UpdateStanding> => ({
  kind: "success",
  data: {
    installedVersion: "1.4.2",
    overview: {
      installedVersion: "1.4.2",
      mode: "manual",
      lastCheck: null,
      lastCompleted: null,
      update: { id: "u-1", version, changesUrl: "#changes", progress },
    },
  },
});

const serverError = (
  status: number,
  retryAfterSeconds: number | null,
): RequestResult<UpdateStanding> => ({
  kind: "serverError",
  status,
  code: null,
  title: "Failed",
  detail: "",
  errors: [],
  retryAfterSeconds,
});

describe("nextProgress", () => {
  it("prepares while the update waits or runs", () => {
    for (const state of ["waiting", "preparing"] as const) {
      expect(nextProgress(PAUSED, standing({ state }), RUN)).toEqual(PREPARING);
    }
  });

  it("is paused only at a 503 that says when to come back", () => {
    expect(nextProgress(PREPARING, serverError(503, 3), RUN)).toEqual(PAUSED);
    expect(nextProgress(PREPARING, serverError(503, null), RUN)).toBe(
      PREPARING,
    );
    expect(nextProgress(PREPARING, serverError(429, 3), RUN)).toBe(PREPARING);
  });

  it("is finished once the version is installed, whatever else is said", () => {
    expect(
      nextProgress(
        PAUSED,
        {
          kind: "success",
          data: { installedVersion: "1.5.0", overview: null },
        },
        RUN,
      ),
    ).toEqual({ kind: "finished", version: "1.5.0" });
  });

  it("fails with a failure of this attempt only", () => {
    const old = failedAt("2026-12-31T10:00:00Z");
    const retry = { ...RUN, failedBefore: old.failure.at.getTime() };
    expect(nextProgress(PREPARING, standing(old), retry)).toBe(PREPARING);
    const failed = failedAt("2026-12-31T10:05:00Z");
    expect(nextProgress(PAUSED, standing(failed), retry)).toEqual({
      kind: "failed",
      failure: failed.failure,
    });
    expect(nextProgress(PAUSED, standing(old), RUN)).toEqual({
      kind: "failed",
      failure: old.failure,
    });
  });

  it("keeps the last stage without a clear answer", () => {
    for (const answer of [
      { kind: "unreachable" },
      { kind: "timeout" },
      { kind: "invalidResponse" },
      serverError(500, null),
    ] as const) {
      expect(nextProgress(PAUSED, answer, RUN)).toBe(PAUSED);
    }
  });

  it("is idle when the update never started or another took its place", () => {
    expect(
      nextProgress(PREPARING, standing({ state: "available" }), RUN),
    ).toEqual({ kind: "idle" });
    expect(
      nextProgress(PREPARING, standing({ state: "preparing" }, "1.6.0"), RUN),
    ).toEqual({ kind: "idle" });
  });
});
