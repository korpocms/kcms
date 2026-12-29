import { describe, expect, it, vi } from "vitest";
import type { RpcClient } from "../../../core/network/public-api/rpc-client";
import type {
  RequestFailure,
  RequestResult,
} from "../../../core/result/public-api/request-result";
import type { RevisionDraft } from "../domain/model/pages";
import { createWebsiteApiGateway } from "./website-api-gateway";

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
    gateway: createWebsiteApiGateway({ call } as unknown as RpcClient),
  };
}

const signal = new AbortController().signal;

const seo = {
  searchTitle: "Unser Haus",
  description: "",
  socialTitle: "",
  socialDescription: "",
  isIndexed: true,
};

const draft: RevisionDraft = {
  seo,
  pageId: "p-1",
  baseRevision: 3,
  title: "Haus",
  blocks: [
    { id: "b1", type: "publisher/unknown/v1", values: [] },
    {
      id: "b2",
      type: "core/text/v1",
      values: [
        { name: "title", value: { kind: "text", text: "" } },
        { name: "text", value: { kind: "text", text: "Hallo" } },
      ],
    },
  ],
};

describe("saving", () => {
  it("sends every value under its field", async () => {
    const { gateway, call } = gatewayWith({
      kind: "success",
      data: { latestRevision: 4 },
    });
    await expect(gateway.save(draft)).resolves.toEqual({
      kind: "saved",
      latestRevision: 4,
    });
    expect(call).toHaveBeenCalledWith("v1/website.revisions.save", {
      pageId: "p-1",
      baseRevision: 3,
      title: "Haus",
      blocks: [
        { id: "b1", type: "publisher/unknown/v1", values: [] },
        {
          id: "b2",
          type: "core/text/v1",
          values: [
            { name: "title", text: "" },
            { name: "text", text: "Hallo" },
          ],
        },
      ],
      seo,
    });
  });

  it("names the refused blocks and fields", async () => {
    const { gateway } = gatewayWith(
      refused(400, null, [
        "/title",
        "/seo/description",
        "/blocks/0",
        "/blocks/1/values/1",
        "/blocks/1/values/1/items/0",
        "/blocks/7",
        "/pageId",
      ]),
    );
    await expect(gateway.save(draft)).resolves.toEqual({
      kind: "rejected",
      problems: [
        { kind: "title" },
        { kind: "seo", field: "description" },
        { kind: "block", blockId: "b1" },
        { kind: "field", blockId: "b2", field: "text" },
        { kind: "field", blockId: "b2", field: "text" },
        { kind: "other" },
        { kind: "other" },
      ],
    });
  });

  it("tells an outdated draft from a missing page", async () => {
    await expect(
      gatewayWith(refused(422, 4)).gateway.save(draft),
    ).resolves.toEqual({ kind: "outdated" });
    await expect(
      gatewayWith(refused(422, 1)).gateway.save(draft),
    ).resolves.toEqual({ kind: "unknownPage" });
    await expect(
      gatewayWith({ kind: "timeout" }).gateway.save(draft),
    ).resolves.toEqual({ kind: "timeout" });
  });
});

describe("a page", () => {
  it("is null when it does not exist", async () => {
    await expect(
      gatewayWith(refused(422, 1)).gateway.page("p-1", signal),
    ).resolves.toEqual({ kind: "success", data: null });
  });

  it("is refused creation by its address or its values", async () => {
    const create = (failure: RequestFailure) =>
      gatewayWith(failure).gateway.create({ title: "Haus", slug: "haus" });
    await expect(create(refused(422, 2))).resolves.toEqual({
      kind: "slugTaken",
    });
    await expect(create(refused(422, 3))).resolves.toEqual({
      kind: "slugReserved",
    });
    await expect(create(refused(400, null, ["/slug"]))).resolves.toEqual({
      kind: "rejected",
      fields: ["slug"],
    });
  });

  it("is refused deletion while visitors see it", async () => {
    await expect(
      gatewayWith(refused(422, 5)).gateway.delete("p-1"),
    ).resolves.toEqual({ kind: "stillPublished" });
    await expect(
      gatewayWith(refused(422, 6)).gateway.unpublish("p-1"),
    ).resolves.toEqual({ kind: "homepage" });
  });
});
