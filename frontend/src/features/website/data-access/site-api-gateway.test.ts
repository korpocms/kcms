import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import { createSiteApiGateway } from "./site-api-gateway";

const refused = (
  status: number,
  code: number | null,
  pointers: readonly string[] = [],
): RequestFailure => ({
  kind: "serverError",
  status,
  code,
  title: "",
  detail: "",
  errors: pointers.map((pointer) => ({ pointer, detail: "" })),
  retryAfterSeconds: null,
});

function gatewayWith(result: RequestResult<unknown>) {
  const call = vi.fn(async () => result);
  return {
    call,
    gateway: createSiteApiGateway({ call } as unknown as RpcClient),
  };
}

const entries = [
  { label: "Haus", target: { kind: "page", pageId: "p-1" } },
  {
    label: "Verband",
    target: { kind: "external", url: "https://verband.example" },
  },
] as const;

const sent = [
  { label: "Haus", pageId: "p-1", url: null },
  { label: "Verband", pageId: null, url: "https://verband.example" },
];

describe("the navigation", () => {
  it("is read and sent with one target per entry", async () => {
    const { gateway, call } = gatewayWith({
      kind: "success",
      data: { entries: sent },
    });
    await expect(
      gateway.navigation(new AbortController().signal),
    ).resolves.toEqual({ kind: "success", data: entries });
    await expect(gateway.saveNavigation(entries)).resolves.toEqual({
      kind: "saved",
    });
    expect(call).toHaveBeenLastCalledWith("v1/website.navigation.save", {
      entries: sent,
    });
  });

  it("names the refused parts of its entries", async () => {
    await expect(
      gatewayWith(
        refused(400, null, ["/entries/0/label", "/entries/1/url", "/entries"]),
      ).gateway.saveNavigation(entries),
    ).resolves.toEqual({
      kind: "rejected",
      problems: [
        { index: 0, field: "label" },
        { index: 1, field: "target" },
      ],
    });
    await expect(
      gatewayWith(refused(422, 1)).gateway.saveNavigation(entries),
    ).resolves.toEqual({ kind: "unknownPage" });
  });
});

describe("the settings", () => {
  it("tell a refused homepage from a refused address", async () => {
    const save = (failure: RequestFailure) =>
      gatewayWith(failure).gateway.saveSettings({
        homepageId: "p-1",
        contactEmail: "x",
      });
    await expect(save(refused(400, null, ["/contactEmail"]))).resolves.toEqual({
      kind: "rejected",
      fields: ["contactEmail"],
    });
    await expect(save(refused(422, 8))).resolves.toEqual({
      kind: "homepageNotPublished",
    });
    await expect(save({ kind: "timeout" })).resolves.toEqual({
      kind: "timeout",
    });
  });
});

describe("another address", () => {
  it("is refused by its form or its owner", async () => {
    const change = (failure: RequestFailure) =>
      gatewayWith(failure).gateway.changeSlug("p-1", "haus");
    await expect(change(refused(400, null, ["/slug"]))).resolves.toEqual({
      kind: "slugInvalid",
    });
    await expect(change(refused(422, 2))).resolves.toEqual({
      kind: "slugTaken",
    });
    await expect(change(refused(422, 3))).resolves.toEqual({
      kind: "slugReserved",
    });
    await expect(change(refused(422, 1))).resolves.toEqual({
      kind: "unknownPage",
    });
  });
});
