import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createOrganizationsApiGateway } from "./organizations-api-gateway";

function gatewayFor(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createOrganizationsApiGateway({ call } as unknown as RpcClient),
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

describe("the page of an organization", () => {
  const { signal } = new AbortController();
  const rheno = {
    id: "o-2",
    slug: "rheno-palatia-koeln",
    type: "KStV",
    name: "Rheno-Palatia",
    city: "Köln",
  };
  const organization = {
    id: "o-1",
    slug: "askania-burgundia-bonn",
    type: "KStV",
    name: "Askania-Burgundia",
    abbreviation: "Ask-Bg",
    city: "Bonn",
    umbrella: "KV",
    umbrellaNumber: "87",
    status: "active",
    colours: null,
    founded: { year: 1853, month: 12, day: null },
    website: "https://askania.example",
    motto: "In necessariis unitas",
    colourVerse: "Grün\nSchwarz",
    anthem: null,
    foxVerse: null,
    mother: rheno,
    mergedInto: null,
    daughters: [rheno],
    mergedFrom: [],
    contact: {
      addressExtra: "c/o Haus Askania",
      street: "Musterstraße 12",
      postalCode: "53113",
      locality: "Bonn",
      phone: null,
      email: "senior@askania.example",
    },
  };

  it("gets the organization with its history and contact details", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { organization },
    });
    await expect(
      gateway.organization("askania-burgundia-bonn", signal),
    ).resolves.toEqual({ kind: "success", data: organization });
    expect(call).toHaveBeenCalledWith(
      "v1/organizations.get",
      { slug: "askania-burgundia-bonn" },
      { signal },
    );
  });

  it("answers an unknown slug with no organization", async () => {
    const { gateway } = gatewayFor(serverError(422, 1));
    await expect(gateway.organization("weg", signal)).resolves.toEqual({
      kind: "success",
      data: null,
    });
  });

  it("passes other failures on", async () => {
    for (const failure of [serverError(422, 2), serverError(500, null)]) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.organization("weg", signal)).resolves.toEqual(
        failure,
      );
    }
  });
});
