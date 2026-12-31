import { RequestPriority } from "../../../core/network/public-api/request-options";
import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createChargierenApiGateway } from "./chargieren-api-gateway";

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createChargierenApiGateway({ call } as unknown as RpcClient),
  };
}

const serverError = (status: number, code: number | null): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

const date = {
  id: "d-1",
  slug: "2027-05-15-125-stiftungsfest",
  date: "2027-05-15",
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00Z",
  endsAt: "2027-05-15T21:59:59Z",
  timeZone: "Europe/Berlin",
  isAllDay: false,
  location: "",
  dressCode: "Vollwichs",
  host: { id: "o-1", name: "KStV Askania-Burgundia Bonn" },
  isCancelled: false,
  participants: [],
  ownMemberId: null,
  canManage: true,
};

const input = {
  name: "125. Stiftungsfest",
  startsAt: "2027-05-15T17:00:00.000Z",
  isAllDay: false,
  location: "",
  dressCode: "Vollwichs",
  hostId: "o-1",
  isCancelled: false,
};

describe("listing Chargiertermine", () => {
  it("asks for the range of days", async () => {
    const { signal } = new AbortController();
    const range = { from: "2027-05-01", to: "2027-08-01" };
    const list = { kind: "success" as const, data: { dates: [] } };
    const { call, gateway } = gatewayFor(list);
    expect(await gateway.list(range, signal)).toBe(list);
    expect(call).toHaveBeenCalledWith("v1/chargieren.list", range, {
      signal,
      priority: RequestPriority.Background,
    });
  });
});

describe("getting a Chargiertermin", () => {
  const { signal } = new AbortController();

  it("returns it, or null for an unknown or hidden one", async () => {
    const found = gatewayFor({ kind: "success", data: date });
    expect(await found.gateway.date(date.slug, signal)).toEqual({
      kind: "success",
      data: date,
    });
    expect(found.call).toHaveBeenCalledWith(
      "v1/chargieren.get",
      { slug: date.slug },
      { signal },
    );
    expect(
      await gatewayFor(serverError(422, 1)).gateway.date("x", signal),
    ).toEqual({ kind: "success", data: null });
  });

  it("passes other failures on", async () => {
    const failure = serverError(500, null);
    expect(await gatewayFor(failure).gateway.date("x", signal)).toBe(failure);
  });
});

describe("saving a Chargiertermin", () => {
  it("sends every field once and returns the saved one", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: date });
    expect(await gateway.save(null, input)).toEqual({ kind: "saved", date });
    expect(call).toHaveBeenCalledWith(
      "v1/chargieren.save",
      { id: null, ...input },
      { retries: 0 },
    );
  });

  it.each([
    [1, "unknown-date"],
    [2, "name-missing"],
    [3, "unknown-host"],
  ])("names the refusal of code %i", async (code, kind) => {
    const { gateway } = gatewayFor(serverError(422, code));
    expect(await gateway.save("d-1", input)).toEqual({ kind });
  });

  it("passes other failures on", async () => {
    const failure = serverError(400, null);
    expect(await gatewayFor(failure).gateway.save("d-1", input)).toBe(failure);
  });
});

describe("deleting a Chargiertermin", () => {
  it("tells a deleted one from an unknown one", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: {} });
    expect(await gateway.delete("d-1")).toEqual({ kind: "deleted" });
    expect(call).toHaveBeenCalledWith("v1/chargieren.delete", { id: "d-1" });
    expect(await gatewayFor(serverError(422, 1)).gateway.delete("d")).toEqual({
      kind: "unknown-date",
    });
  });
});

describe("listing the visits to a host", () => {
  it("asks for the host and passes the answer on", async () => {
    const { signal } = new AbortController();
    const answer = {
      kind: "success" as const,
      data: { timeZone: "Europe/Berlin", visits: [] },
    };
    const { call, gateway } = gatewayFor(answer);
    expect(await gateway.visits("o-1", signal)).toBe(answer);
    expect(call).toHaveBeenCalledWith(
      "v1/chargieren.visits",
      { hostId: "o-1" },
      { signal },
    );
  });
});

describe("changing who takes part", () => {
  it("sends each change and returns the changed Chargiertermin", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: date });
    const changed = { kind: "changed", date };
    expect(await gateway.signUp("d-1")).toEqual(changed);
    expect(await gateway.signOff("d-1")).toEqual(changed);
    expect(await gateway.addParticipants("d-1", ["m-1", "m-2"])).toEqual(
      changed,
    );
    expect(await gateway.removeParticipant("d-1", "m-1")).toEqual(changed);
    expect(call.mock.calls).toEqual([
      ["v1/chargieren.signUp", { id: "d-1" }],
      ["v1/chargieren.signOff", { id: "d-1" }],
      [
        "v1/chargieren.addParticipants",
        { id: "d-1", memberIds: ["m-1", "m-2"] },
      ],
      ["v1/chargieren.removeParticipant", { id: "d-1", memberId: "m-1" }],
    ]);
  });

  it.each([
    [1, "unknown-date"],
    [4, "no-member"],
    [5, "unknown-member"],
    [6, "date-cancelled"],
  ])("names the refusal of code %i", async (code, kind) => {
    const { gateway } = gatewayFor(serverError(422, code));
    expect(await gateway.addParticipants("d-1", ["m-1"])).toEqual({ kind });
  });

  it("passes other failures on", async () => {
    const failure = serverError(500, null);
    expect(await gatewayFor(failure).gateway.signUp("d-1")).toBe(failure);
  });
});
