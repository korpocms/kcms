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

describe("changing the register", () => {
  const saved = {
    id: "o-1",
    slug: "zollern-tuebingen",
    type: "KStV",
    name: "Zollern",
    abbreviation: null,
    city: "Tübingen",
    umbrella: null,
    umbrellaNumber: null,
    status: "active",
    colours: null,
    founded: { year: 1871, month: null, day: null },
    website: null,
    motto: null,
    colourVerse: null,
    anthem: null,
    foxVerse: null,
    mother: null,
    mergedInto: null,
    daughters: [],
    mergedFrom: [],
    contact: null,
  };
  const input = {
    name: "Zollern",
    abbreviation: null,
    type: "KStV",
    umbrella: null,
    umbrellaNumber: null,
    city: "Tübingen",
    contact: {
      addressExtra: null,
      street: "Gartenstraße 1",
      postalCode: null,
      locality: null,
      phone: null,
      email: null,
    },
    website: null,
    founded: { year: 1871, month: null, day: null },
    motto: null,
    colourVerse: null,
    anthem: null,
    foxVerse: null,
    status: "active",
    motherId: null,
    mergedIntoId: null,
    colours: {
      stripeIds: ["c-black", "c-gold"],
      groundId: null,
      percussionTopId: null,
      percussionBottomId: null,
    },
  } as const;

  it("saves every field once, with the contact details and colours flat", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { organization: saved },
    });
    await expect(gateway.save(null, input)).resolves.toEqual({
      kind: "saved",
      organization: saved,
    });
    expect(call).toHaveBeenCalledWith(
      "v1/organizations.save",
      {
        id: null,
        organization: {
          name: "Zollern",
          abbreviation: null,
          type: "KStV",
          umbrella: null,
          umbrellaNumber: null,
          city: "Tübingen",
          addressExtra: null,
          street: "Gartenstraße 1",
          postalCode: null,
          locality: null,
          phone: null,
          email: null,
          website: null,
          founded: { year: 1871, month: null, day: null },
          motto: null,
          colourVerse: null,
          anthem: null,
          foxVerse: null,
          status: "active",
          motherId: null,
          mergedIntoId: null,
          colours: {
            stripes: ["c-black", "c-gold"],
            groundId: null,
            percussionTopId: null,
            percussionBottomId: null,
          },
        },
      },
      { retries: 0 },
    );
  });

  it("names each refusal of saving and passes other failures on", async () => {
    const refusals = [
      [1, "unknown-organization"],
      [2, "unknown-colour"],
      [3, "invalid-colours"],
      [4, "invalid-founding-date"],
      [5, "mother-cycle"],
      [6, "invalid-merged-into"],
    ] as const;
    for (const [code, kind] of refusals) {
      const { gateway } = gatewayFor(serverError(422, code));
      await expect(gateway.save("o-1", input)).resolves.toEqual({ kind });
    }
    for (const failure of [serverError(422, 7), serverError(400, null)]) {
      const { gateway } = gatewayFor(failure);
      await expect(gateway.save("o-1", input)).resolves.toEqual(failure);
    }
  });

  it("deletes an organization", async () => {
    const { call, gateway } = gatewayFor({ kind: "success", data: {} });
    await expect(gateway.delete("o-1")).resolves.toEqual({ kind: "deleted" });
    expect(call).toHaveBeenCalledWith("v1/organizations.delete", { id: "o-1" });
  });

  it("names the refusals of deleting and passes other failures on", async () => {
    const unknown = gatewayFor(serverError(422, 1)).gateway;
    await expect(unknown.delete("o-1")).resolves.toEqual({
      kind: "unknown-organization",
    });
    const referenced = gatewayFor(serverError(422, 7)).gateway;
    await expect(referenced.delete("o-1")).resolves.toEqual({
      kind: "still-referenced",
    });
    const { gateway } = gatewayFor({ kind: "unreachable" });
    await expect(gateway.delete("o-1")).resolves.toEqual({
      kind: "unreachable",
    });
  });
});

describe("the palette", () => {
  const { signal } = new AbortController();
  const mint = {
    id: "c-mint",
    name: "Mint",
    aliases: ["minze"],
    adjective: "mint",
    invariable: false,
    drawing: null,
    usage: 3,
  };

  it("lists the colours with their spellings and usage", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { colours: [mint] },
    });

    await expect(gateway.colours(signal)).resolves.toEqual({
      kind: "success",
      data: [mint],
    });
    expect(call).toHaveBeenCalledWith(
      "v1/organizations.colours.list",
      {},
      { signal },
    );
  });

  it("saves a colour once, flat", async () => {
    const { call, gateway } = gatewayFor({
      kind: "success",
      data: { colour: mint },
    });
    const input = {
      name: "Mint",
      aliases: ["minze"],
      adjective: "mint",
      invariable: false,
      drawing: null,
    };

    await expect(gateway.saveColour(null, input)).resolves.toEqual({
      kind: "saved",
      colour: mint,
    });
    expect(call).toHaveBeenCalledWith(
      "v1/organizations.colours.save",
      { id: null, ...input },
      { retries: 0 },
    );
  });

  it("names each refusal of saving a colour and passes other failures on", async () => {
    for (const [code, kind] of [
      [2, "unknown-colour"],
      [8, "name-taken"],
      [9, "alias-taken"],
      [10, "invalid-drawing"],
    ] as const) {
      const { gateway } = gatewayFor(serverError(422, code));
      await expect(
        gateway.saveColour("c-mint", { ...mint, drawing: "#98FF98" }),
      ).resolves.toEqual({ kind });
    }
    const failure = serverError(500, null);
    await expect(
      gatewayFor(failure).gateway.saveColour(null, mint),
    ).resolves.toBe(failure);
  });

  it("names the refusals of deleting a colour and passes other failures on", async () => {
    await expect(
      gatewayFor({ kind: "success", data: {} }).gateway.deleteColour("c-mint"),
    ).resolves.toEqual({ kind: "deleted" });
    await expect(
      gatewayFor(serverError(422, 11)).gateway.deleteColour("c-mint"),
    ).resolves.toEqual({ kind: "in-use" });
    await expect(
      gatewayFor(serverError(422, 2)).gateway.deleteColour("c-mint"),
    ).resolves.toEqual({ kind: "unknown-colour" });
    const failure = serverError(422, 99);
    await expect(
      gatewayFor(failure).gateway.deleteColour("c-mint"),
    ).resolves.toBe(failure);
  });
});

describe("the import", () => {
  const file = new File(["{}"], "kv.json", { type: "application/json" });

  function importGatewayFor(result: RequestResult<unknown>) {
    const upload = vi.fn(async () => result);
    return {
      upload,
      gateway: createOrganizationsApiGateway({
        upload,
      } as unknown as RpcClient),
    };
  }

  const refused = (code: number, pointer: string | null): RequestFailure => ({
    kind: "serverError",
    status: 422,
    code,
    title: "",
    detail: "",
    errors: pointer === null ? [] : [{ pointer, detail: "" }],
    retryAfterSeconds: null,
  });

  it("previews the file", async () => {
    const preview = {
      added: [{ key: "a", title: "KStV Askania", city: "Bonn" }],
      changed: [
        { key: "b", title: "AV Zollern", city: "Tübingen", fields: ["phone"] },
      ],
      takenOver: [
        { key: "c", title: "Rhenania", city: "Köln", cleared: ["motto"] },
      ],
      ambiguous: [],
      unchanged: 3,
      unknownColours: ["Mint"],
      unresolved: [{ key: "a", field: "mother", missing: "x" }],
    };
    const { upload, gateway } = importGatewayFor({
      kind: "success",
      data: preview,
    });
    await expect(gateway.previewImport(file)).resolves.toEqual({
      kind: "previewed",
      preview,
    });
    expect(upload).toHaveBeenCalledWith(
      "v1/organizations.import.preview",
      {},
      file,
    );
  });

  it("imports the file once", async () => {
    const result = { added: 1, changed: 2, takenOver: 0, coloursAdded: [] };
    const { upload, gateway } = importGatewayFor({
      kind: "success",
      data: result,
    });
    await expect(gateway.applyImport(file)).resolves.toEqual({
      kind: "imported",
      result,
    });
    expect(upload).toHaveBeenCalledWith(
      "v1/organizations.import.apply",
      {},
      file,
      { retries: 0 },
    );
  });

  it("names the reason of a refused file with its place", async () => {
    const cases: [number, string | null, string, string][] = [
      [12, "/file", "not-json", ""],
      [13, "/file/format", "unknown-format", "format"],
      [14, "/file/version", "unsupported-version", "version"],
      [
        15,
        "/file/organizations/3/city",
        "missing-field",
        "organizations[3].city",
      ],
      [16, "/file/organizations", "wrong-type", "organizations"],
      [
        17,
        "/file/organizations/12/colours/stripes",
        "invalid-value",
        "organizations[12].colours.stripes",
      ],
      [18, null, "duplicate-key", ""],
    ];
    for (const [code, pointer, reason, path] of cases) {
      const { gateway } = importGatewayFor(refused(code, pointer));
      await expect(gateway.previewImport(file)).resolves.toEqual({
        kind: "invalidFile",
        reason,
        path,
      });
      await expect(gateway.applyImport(file)).resolves.toEqual({
        kind: "invalidFile",
        reason,
        path,
      });
    }
  });

  it("passes other failures on", async () => {
    const other = serverError(422, 1);
    await expect(
      importGatewayFor(other).gateway.previewImport(file),
    ).resolves.toEqual(other);
    await expect(
      importGatewayFor({ kind: "timeout" }).gateway.applyImport(file),
    ).resolves.toEqual({ kind: "timeout" });
  });
});
