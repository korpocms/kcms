import { describe, expect, it } from "vitest";
import type {
  UpdateMode,
  UpdateProgress,
  UpdatesOverview,
} from "../../domain/public-api/packages-facade";
import { needsAttention } from "./needs-attention";

const overview = (
  mode: UpdateMode,
  progress: UpdateProgress | null,
): UpdatesOverview => ({
  installedVersion: "1.0.0",
  mode,
  lastCheck: null,
  lastCompleted: null,
  update:
    progress === null
      ? null
      : {
          id: "u1",
          version: "1.1.0",
          changesUrl: "https://example.org/changes",
          progress,
        },
});

const failed = (retryAt: Date | null): UpdateProgress => ({
  state: "failed",
  failure: {
    step: "download",
    detail: "Timeout",
    at: new Date("2027-01-01T10:00:00Z"),
    retryAt,
  },
});

const RETRY_AT = new Date("2027-01-01T11:00:00Z");

describe("needsAttention", () => {
  it.each<[string, UpdateMode, UpdateProgress | null, boolean]>([
    ["available", "manual", { state: "available" }, true],
    ["available", "automatic", { state: "available" }, false],
    ["failed for good", "manual", failed(null), true],
    ["failed for good", "automatic", failed(null), true],
    ["failed with a retry", "manual", failed(RETRY_AT), true],
    ["failed with a retry", "automatic", failed(RETRY_AT), false],
    ["waiting", "manual", { state: "waiting" }, false],
    ["waiting", "automatic", { state: "waiting" }, false],
    ["preparing", "manual", { state: "preparing" }, false],
    ["preparing", "automatic", { state: "preparing" }, false],
    [
      "unsuitable",
      "manual",
      { state: "unsuitable", requiredPhp: ">=8.6" },
      false,
    ],
    [
      "unsuitable",
      "automatic",
      { state: "unsuitable", requiredPhp: ">=8.6" },
      false,
    ],
    ["no update", "manual", null, false],
    ["no update", "automatic", null, false],
  ])("%s in %s mode", (_, mode, progress, expected) => {
    expect(needsAttention(overview(mode, progress))).toBe(expected);
  });
});
