import { describe, expect, it } from "vitest";
import type {
  ListChoiceOutcome,
  ListsProfileEntry,
} from "../../domain/public-api/distribution-lists-facade";
import { createChoiceSaver } from "./choice-saver";

const profile: ListsProfileEntry = { own: true, editable: true, lists: [] };
const saved: ListChoiceOutcome = { kind: "saved", profile };

/** A server that answers each request only when the test says so. */
function slowServer() {
  const requests: string[] = [];
  const answers: ((outcome: ListChoiceOutcome) => void)[] = [];
  return {
    requests,
    save: (listId: string, on: boolean) => {
      requests.push(`${listId} ${on ? "on" : "off"}`);
      return new Promise<ListChoiceOutcome>((resolve) => answers.push(resolve));
    },
    async answer(outcome: ListChoiceOutcome) {
      answers.shift()?.(outcome);
      // Lets the saver send the next request.
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

describe("saving choices", () => {
  it("sends the last of several quick clicks last", async () => {
    const saver = createChoiceSaver();
    const server = slowServer();
    expect(saver.want("hannover", true)).toBe(true);
    const run = saver.run(server.save);

    expect(saver.want("hannover", false)).toBe(false);
    expect(server.requests).toEqual(["hannover on"]);
    await server.answer(saved);
    expect(server.requests).toEqual(["hannover on", "hannover off"]);
    expect(saver.unconfirmed()).toEqual(new Map([["hannover", false]]));
    await server.answer(saved);

    await expect(run).resolves.toEqual(saved);
    expect(saver.unconfirmed().size).toBe(0);
  });

  it("starts once for two clicks before the first request", () => {
    const saver = createChoiceSaver();
    expect(saver.want("hannover", true)).toBe(true);
    expect(saver.want("hannover", false)).toBe(false);
  });

  it("does not repeat what was clicked back meanwhile", async () => {
    const saver = createChoiceSaver();
    const server = slowServer();
    saver.want("hannover", true);
    const run = saver.run(server.save);
    saver.want("hannover", false);
    saver.want("hannover", true);
    await server.answer(saved);

    await run;
    expect(server.requests).toEqual(["hannover on"]);
  });

  it("saves several lists one after the other", async () => {
    const saver = createChoiceSaver();
    const server = slowServer();
    saver.want("hannover", true);
    const run = saver.run(server.save);
    saver.want("zeitung", true);
    await server.answer(saved);
    expect(server.requests).toEqual(["hannover on", "zeitung on"]);
    await server.answer(saved);
    await expect(run).resolves.toEqual(saved);
  });

  it("drops the other wishes after a refusal and starts anew", async () => {
    const saver = createChoiceSaver();
    const server = slowServer();
    saver.want("hannover", true);
    const run = saver.run(server.save);
    saver.want("zeitung", true);
    await server.answer({ kind: "not-allowed" });

    await expect(run).resolves.toEqual({ kind: "not-allowed" });
    expect(server.requests).toEqual(["hannover on"]);
    expect(saver.unconfirmed().size).toBe(0);
    expect(saver.want("zeitung", true)).toBe(true);
  });
});
