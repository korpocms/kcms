import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RequestResult } from "../../../../core/result/public-api/request-result";
import type { UpdateStanding } from "../../domain/public-api/packages-facade";
import { followInstall } from "./follow-install";
import type { InstallProgress } from "./install-progress";

const PAUSE: RequestResult<UpdateStanding> = {
  kind: "serverError",
  status: 503,
  code: null,
  title: "Failed",
  detail: "",
  errors: [],
  retryAfterSeconds: 3,
};
const INSTALLED: RequestResult<UpdateStanding> = {
  kind: "success",
  data: { installedVersion: "1.5.0", overview: null },
};

function follow(options: {
  answers: readonly RequestResult<UpdateStanding>[];
  advance?: () => Promise<unknown>;
}) {
  const answers = [...options.answers];
  const standing = vi.fn(
    async (_signal: AbortSignal) => answers.shift() ?? PAUSE,
  );
  const advance = vi.fn(options.advance ?? (async () => undefined));
  const seen: InstallProgress["kind"][] = [];
  const stop = followInstall({
    run: { version: "1.5.0", failedBefore: null },
    standing,
    advance,
    onAnswer: (progress) => seen.push(progress.kind),
  });
  return { standing, advance, seen, stop };
}

describe("followInstall", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("asks every two seconds until the update is done", async () => {
    const { standing, advance, seen } = follow({
      answers: [{ kind: "unreachable" }, PAUSE, INSTALLED],
    });
    await vi.advanceTimersByTimeAsync(4000);
    expect(seen).toEqual(["preparing", "paused", "finished"]);
    const ticks = advance.mock.calls.length;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(standing).toHaveBeenCalledTimes(3);
    expect(advance).toHaveBeenCalledTimes(ticks);
  });

  it("never triggers steps while the last trigger still works", async () => {
    let finish = () => {};
    const { standing, advance } = follow({
      answers: [],
      advance: () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(advance).toHaveBeenCalledTimes(1);
    expect(standing.mock.calls.length).toBeGreaterThan(3);
    finish();
    await vi.advanceTimersByTimeAsync(2000);
    expect(advance).toHaveBeenCalledTimes(2);
  });

  it("stops when the page is left, with the running question", async () => {
    const { standing, advance, seen, stop } = follow({ answers: [] });
    stop();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(standing).toHaveBeenCalledTimes(1);
    expect(standing.mock.calls[0]?.[0].aborted).toBe(true);
    expect(advance).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([]);
  });
});
