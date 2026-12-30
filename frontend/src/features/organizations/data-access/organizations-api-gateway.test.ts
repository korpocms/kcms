import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type { RequestResult } from "../../../core/result/public-api/request-result";
import { createOrganizationsApiGateway } from "./organizations-api-gateway";

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createOrganizationsApiGateway({ call } as unknown as RpcClient),
  };
}

const gold = {
  id: "c-gold",
  name: "Gold",
  adjective: "golden",
  invariable: false,
  drawing: "#D4A72C",
};
const black = { ...gold, id: "c-black", name: "Schwarz", adjective: "schwarz" };

describe("the register", () => {
  const { signal } = new AbortController();

  it("lists the organizations with their colours", async () => {
    const organization = {
      id: "o-1",
      slug: "zollern-tuebingen",
      type: "KStV",
      name: "Zollern",
      abbreviation: "Zo",
      city: "Tübingen",
      umbrella: "KV",
      umbrellaNumber: "42",
      status: "active",
      colours: {
        stripes: [black, gold],
        ground: null,
        percussionTop: gold,
        percussionBottom: gold,
      },
    };
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: {
        organizations: [organization, { ...organization, colours: null }],
      },
    });
    await expect(gateway.list(signal)).resolves.toEqual({
      kind: "success",
      data: [organization, { ...organization, colours: null }],
    });
    expect(call).toHaveBeenCalledWith("v1/organizations.list", {}, { signal });
  });

  it("passes failures on", async () => {
    const { gateway } = gatewayFor({ kind: "timeout" });
    await expect(gateway.list(signal)).resolves.toEqual({ kind: "timeout" });
  });
});
