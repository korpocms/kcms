import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createAffiliationsApiGateway } from "./affiliations-api-gateway";

const serverError = (
  status: number,
  code: number | null = null,
): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: [],
  retryAfterSeconds: null,
});

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createAffiliationsApiGateway({ call } as unknown as RpcClient),
  };
}

const { signal } = new AbortController();

const reception = { semester: "2014W", title: "Rezeption", note: null };

const input = { organizationId: "o-1", steps: [reception] };

const alania = { id: "o-1", name: "AV Alania Bonn", colours: null };

const profile = {
  affiliations: [{ id: "a-1", organization: alania, steps: [reception] }],
  canEdit: true,
};

describe("the section of a profile", () => {
  it("is visible with the affiliations", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: profile });
    expect(await gateway.profile("anna", signal)).toEqual({
      kind: "success",
      data: { kind: "visible", profile },
    });
    expect(call).toHaveBeenCalledWith(
      "v1/affiliations.profile.get",
      { memberId: "anna" },
      { signal },
    );
  });

  it("is hidden without the permission", async () => {
    const { gateway } = gatewayFor(serverError(403));
    expect(await gateway.profile("anna", signal)).toEqual({
      kind: "success",
      data: { kind: "hidden" },
    });
  });

  it("passes other failures on", async () => {
    const { gateway } = gatewayFor({ kind: "timeout" });
    expect(await gateway.profile("anna", signal)).toEqual({ kind: "timeout" });
  });
});

describe("saving an affiliation", () => {
  it("returns the section with it", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: profile });
    expect(await gateway.save("anna", input)).toEqual({
      kind: "saved",
      profile,
    });
    expect(call).toHaveBeenCalledWith("v1/affiliations.save", {
      memberId: "anna",
      organizationId: "o-1",
      steps: [reception],
    });
  });

  it("tells the refusals apart", async () => {
    for (const [code, kind] of [
      [1, "unknown-member"],
      [2, "unknown-organization"],
      [3, "already-affiliated"],
    ] as const) {
      const { gateway } = gatewayFor(serverError(422, code));
      expect(await gateway.save("anna", input)).toEqual({ kind });
    }
  });

  it("passes other failures on", async () => {
    const { gateway } = gatewayFor(serverError(403));
    expect(await gateway.save("anna", input)).toEqual(serverError(403));
  });
});

describe("the choices", () => {
  it("are the organizations", async () => {
    const { gateway } = gatewayFor({
      kind: "success",
      data: { organizations: [alania] },
    });
    expect(await gateway.choices(signal)).toEqual({
      kind: "success",
      data: [alania],
    });
  });

  it("pass failures on", async () => {
    const { gateway } = gatewayFor({ kind: "unreachable" });
    expect(await gateway.choices(signal)).toEqual({ kind: "unreachable" });
  });
});

describe("the members of an organization", () => {
  it("are those the API lists", async () => {
    const members = [
      {
        memberId: "anna",
        name: "Anna Berg",
        steps: [reception],
        endedIn: null,
      },
    ];
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { members },
    });
    expect(await gateway.membersOf("o-1", signal)).toEqual({
      kind: "success",
      data: members,
    });
    expect(call).toHaveBeenCalledWith(
      "v1/affiliations.organization.members",
      { organizationId: "o-1" },
      { signal },
    );
  });

  it("pass failures on", async () => {
    const { gateway } = gatewayFor(serverError(403));
    expect(await gateway.membersOf("o-1", signal)).toEqual(serverError(403));
  });
});
