import { describe, expect, it } from "vitest";
import type {
  UpdateProgress,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import { failureReasonOf, phpNeedOf, updatesPageOf } from "./updates-page";

const AT = new Date("2026-12-31T10:00:00Z");
const RETRY = new Date("2026-12-31T11:00:00Z");

const UP_TO_DATE: UpdatesOverview = {
  installedVersion: "1.4.2",
  mode: "automatic",
  lastCheck: { at: AT, failed: false },
  lastCompleted: null,
  update: null,
};

const withUpdate = (progress: UpdateProgress): UpdatesOverview => ({
  ...UP_TO_DATE,
  update: { id: "u-1", version: "1.5.0", changesUrl: "#changes", progress },
});

describe("updatesPageOf", () => {
  it("is up to date only after a check that succeeded", () => {
    const kindOf = (overview: UpdatesOverview) =>
      updatesPageOf(overview).status.kind;
    expect(kindOf(UP_TO_DATE)).toBe("upToDate");
    expect(kindOf({ ...UP_TO_DATE, lastCheck: null })).toBe("neverChecked");
    expect(kindOf({ ...UP_TO_DATE, lastCheck: { at: AT, failed: true } })).toBe(
      "checkFailed",
    );
  });

  it("names the development version, which gets no updates", () => {
    expect(
      updatesPageOf({
        ...withUpdate({ state: "available" }),
        installedVersion: "development",
      }),
    ).toMatchObject({
      status: { kind: "development" },
      installed: { kind: "development" },
    });
  });

  it("shows an available update with the mode that decides its start", () => {
    expect(
      updatesPageOf({ ...withUpdate({ state: "available" }), mode: "manual" })
        .status,
    ).toEqual({
      kind: "available",
      version: "1.5.0",
      changesUrl: "#changes",
      mode: "manual",
    });
  });

  it("keeps an update visible when the last check failed", () => {
    expect(
      updatesPageOf({
        ...withUpdate({ state: "available" }),
        lastCheck: { at: AT, failed: true },
      }),
    ).toMatchObject({
      status: { kind: "available" },
      lastCheck: { kind: "failed", at: AT },
    });
  });

  it("shows the installation it follows instead of the known state", () => {
    const installation = {
      stage: "paused",
      version: "1.5.0",
      changesUrl: "#changes",
    } as const;
    // The new version may answer first, without an update left to show.
    for (const overview of [withUpdate({ state: "available" }), UP_TO_DATE]) {
      expect(updatesPageOf(overview, installation).status).toEqual({
        kind: "installing",
        ...installation,
      });
    }
  });

  it("tells whether KCMS tries a failed update again", () => {
    const failure = { step: "pause", detail: "pause: No.", at: AT } as const;
    expect(
      updatesPageOf(
        withUpdate({
          state: "failed",
          failure: { ...failure, retryAt: RETRY },
        }),
      ).status,
    ).toMatchObject({ reason: "prepare", retry: { kind: "at", time: RETRY } });
    expect(
      updatesPageOf(
        withUpdate({ state: "failed", failure: { ...failure, retryAt: null } }),
      ).status,
    ).toMatchObject({ retry: { kind: "none" } });
  });
});

describe("failureReasonOf", () => {
  it("groups the steps", () => {
    expect(
      (
        [
          "download",
          "extract",
          "check",
          "place",
          "pause",
          "snapshot",
          "migrate",
          "activate",
          "verify",
        ] as const
      ).map(failureReasonOf),
    ).toEqual([
      "download",
      "download",
      "check",
      "prepare",
      "prepare",
      "prepare",
      "migrate",
      "activate",
      "activate",
    ]);
  });
});

describe("phpNeedOf", () => {
  it("reads a minimum version and keeps other constraints", () => {
    expect(phpNeedOf(">=8.6")).toEqual({ kind: "minimum", version: "8.6" });
    expect(phpNeedOf(">= 8.6.1")).toEqual({
      kind: "minimum",
      version: "8.6.1",
    });
    expect(phpNeedOf("^8.6 || ^9.0")).toEqual({
      kind: "constraint",
      constraint: "^8.6 || ^9.0",
    });
  });
});
