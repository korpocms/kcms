import { describe, expect, it } from "vitest";
import type {
  UpdateMode,
  UpdateProgress,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import { modeEffectOf } from "./mode-effect";

const overview = (
  mode: UpdateMode,
  progress: UpdateProgress | null,
): UpdatesOverview => ({
  installedVersion: "1.4.2",
  mode,
  lastCheck: null,
  lastCompleted: null,
  update:
    progress === null
      ? null
      : {
          id: "u-1",
          version: "1.5.0",
          changesUrl: "https://example.org/changes",
          progress,
        },
});

const failed: UpdateProgress = {
  state: "failed",
  failure: {
    step: "migrate",
    detail: "migrate: No.",
    at: new Date("2026-12-31T11:00:00Z"),
    retryAt: null,
  },
};

describe("the effect of a change of the update mode", () => {
  it("is that the version that waits is installed", () => {
    expect(
      modeEffectOf(overview("manual", { state: "available" }), "automatic"),
    ).toEqual({ kind: "installs", version: "1.5.0" });
  });

  it("is that a failed version is tried again", () => {
    expect(modeEffectOf(overview("manual", failed), "automatic")).toEqual({
      kind: "retries",
      version: "1.5.0",
    });
  });

  it.each([
    ["no version is known", overview("manual", null), "automatic"],
    [
      "the version does not fit the server",
      overview("manual", { state: "unsuitable", requiredPhp: ">=8.6" }),
      "automatic",
    ],
    [
      "the mode stays automatic",
      overview("automatic", { state: "available" }),
      "automatic",
    ],
    [
      "the mode becomes manual",
      overview("automatic", { state: "available" }),
      "manual",
    ],
  ] as const)("is none while %s", (_, state, chosen) => {
    expect(modeEffectOf(state, chosen)).toEqual({ kind: "none" });
  });
});
