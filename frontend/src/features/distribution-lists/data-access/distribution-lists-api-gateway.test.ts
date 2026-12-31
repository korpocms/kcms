import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createDistributionListsApiGateway } from "./distribution-lists-api-gateway";

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createDistributionListsApiGateway({
      call,
    } as unknown as RpcClient),
  };
}

const refused = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

const list = {
  id: "l-1",
  name: "Aktivenpost",
  description: null,
  hidden: false,
  memberCount: 12,
};
const details = {
  list,
  statusRules: [{ statusId: "s-1", name: "Fux", rule: "always" as const }],
  positionRules: [
    { positionId: "p-1", name: "Fuchsmajor", rule: "always" as const },
  ],
  positions: [{ id: "p-1", name: "Fuchsmajor" }],
  members: [
    {
      memberRef: "m-1",
      name: "Moritz Fischer",
      statusName: "Bursch",
      reason: "position" as const,
      subjectName: "Fuchsmajor",
    },
  ],
  candidates: [{ memberRef: "m-2", name: "Karl Kunz", statusName: null }],
};

describe("the section of a profile", () => {
  const { signal } = new AbortController();
  const profile = {
    own: true,
    editable: true,
    lists: [
      {
        id: "l-1",
        name: "Hannover",
        description: null,
        on: true,
        control: "switch" as const,
        reason: "own_choice" as const,
      },
    ],
  };

  it("is visible with the lists", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: profile });
    await expect(gateway.profile("m-1", signal)).resolves.toEqual({
      kind: "success",
      data: { kind: "visible", profile },
    });
    expect(call).toHaveBeenCalledWith(
      "v1/distributionLists.profile.get",
      { memberRef: "m-1" },
      { signal },
    );
  });

  it("is hidden without the permission and passes other failures on", async () => {
    await expect(
      gatewayFor(refused(403, null)).gateway.profile("m-1", signal),
    ).resolves.toEqual({ kind: "success", data: { kind: "hidden" } });
    await expect(
      gatewayFor({ kind: "timeout" }).gateway.profile("m-1", signal),
    ).resolves.toEqual({ kind: "timeout" });
  });

  it("joins a Verteiler", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: profile });
    await expect(gateway.saveChoice("m-1", "l-1", true)).resolves.toEqual({
      kind: "saved",
      profile,
    });
    expect(call).toHaveBeenCalledWith("v1/distributionLists.profile.save", {
      memberRef: "m-1",
      listId: "l-1",
      on: true,
    });
  });

  it.each([
    [1, "unknown-list"],
    [4, "unknown-member"],
    [5, "not-allowed"],
  ])("tells the refusal %i apart", async (code, kind) => {
    const { gateway } = gatewayFor(refused(422, code));
    await expect(gateway.saveChoice("m-1", "l-1", false)).resolves.toEqual({
      kind,
    });
  });

  it("passes other failures of a choice on", async () => {
    const { gateway } = gatewayFor(refused(403, null));
    await expect(gateway.saveChoice("m-1", "l-1", false)).resolves.toEqual(
      refused(403, null),
    );
  });
});

describe("reading the Verteiler", () => {
  const { signal } = new AbortController();

  it("lists them with their number of members", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { lists: [list] },
    });
    await expect(gateway.lists(signal)).resolves.toEqual({
      kind: "success",
      data: [list],
    });
    expect(call).toHaveBeenCalledWith(
      "v1/distributionLists.list",
      {},
      { signal },
    );
  });

  it("gets one with its rules and members", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: details });
    await expect(gateway.list("l-1", signal)).resolves.toEqual({
      kind: "success",
      data: details,
    });
    expect(call).toHaveBeenCalledWith(
      "v1/distributionLists.get",
      { id: "l-1" },
      { signal },
    );
  });

  it("answers an unknown ID with no Verteiler and passes failures on", async () => {
    await expect(
      gatewayFor(refused(422, 1)).gateway.list("weg", signal),
    ).resolves.toEqual({ kind: "success", data: null });
    for (const failure of [refused(422, 2), refused(403, null)]) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.list("l-1", signal)).resolves.toBe(failure);
      await expect(gateway.lists(signal)).resolves.toBe(failure);
    }
  });
});

describe("changing the Verteiler", () => {
  const input = {
    name: "Aktivenpost",
    description: null,
    hidden: false,
    statusRules: details.statusRules,
    positionRules: details.positionRules,
  };

  it("saves the fields and rules once, without the names", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: details });
    await expect(gateway.save(null, input)).resolves.toEqual({
      kind: "saved",
      details,
    });
    expect(call).toHaveBeenCalledWith(
      "v1/distributionLists.save",
      {
        id: null,
        name: "Aktivenpost",
        description: null,
        hidden: false,
        statusRules: [{ statusId: "s-1", rule: "always" }],
        positionRules: [{ positionId: "p-1", rule: "always" }],
      },
      { retries: 0 },
    );
  });

  it("names each refusal of saving and passes other failures on", async () => {
    for (const [code, kind] of [
      [1, "unknown-list"],
      [2, "name-empty"],
      [3, "name-taken"],
    ] as const) {
      const { gateway } = gatewayFor(refused(422, code));
      await expect(gateway.save("l-1", input)).resolves.toEqual({ kind });
    }
    for (const failure of [refused(422, 99), refused(400, null)]) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.save("l-1", input)).resolves.toBe(failure);
    }
  });

  it.each([
    ["addEntry", "v1/distributionLists.entries.add"],
    ["removeEntry", "v1/distributionLists.entries.remove"],
  ] as const)(
    "%s names the refusals and passes failures on",
    async (change, operation) => {
      const { call, gateway } = gatewayFor({ kind: "success", data: details });
      await expect(gateway[change]("l-1", "m-2")).resolves.toEqual({
        kind: "saved",
        details,
      });
      expect(call).toHaveBeenCalledWith(operation, {
        listId: "l-1",
        memberRef: "m-2",
      });
      for (const [code, kind] of [
        [1, "unknown-list"],
        [4, "unknown-member"],
        [6, "not-by-hand"],
        [7, "unknown-member"],
      ] as const) {
        await expect(
          gatewayFor(refused(422, code)).gateway[change]("l-1", "m-2"),
        ).resolves.toEqual({ kind });
      }
      for (const failure of [refused(422, 99), refused(403, null)]) {
        await expect(
          gatewayFor(failure).gateway[change]("l-1", "m-2"),
        ).resolves.toBe(failure);
      }
    },
  );

  it("deletes a Verteiler, tells when it is gone, and passes failures on", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: {} });
    await expect(gateway.delete("l-1")).resolves.toEqual({ kind: "deleted" });
    expect(call).toHaveBeenCalledWith("v1/distributionLists.delete", {
      id: "l-1",
    });
    await expect(
      gatewayFor(refused(422, 1)).gateway.delete("l-1"),
    ).resolves.toEqual({ kind: "unknown-list" });
    const failure = refused(500, null);
    await expect(gatewayFor(failure).gateway.delete("l-1")).resolves.toBe(
      failure,
    );
  });
});
