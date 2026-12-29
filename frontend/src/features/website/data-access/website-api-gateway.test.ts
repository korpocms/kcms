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

const seo: RevisionDraft["seo"] = {
  searchTitle: "Unser Haus",
  description: "",
  socialTitle: "",
  socialDescription: "",
  isIndexed: true,
  image: {
    kind: "image",
    imageId: "i-9",
    alt: "Das Haus",
    isDecorative: false,
  },
};

/** The SEO attributes as the API carries them. */
const sentSeo = {
  ...seo,
  image: { id: "i-9", alt: "Das Haus", isDecorative: false },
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
    {
      id: "b3",
      type: "core/events/v1",
      values: [
        { name: "count", value: { kind: "number", number: 3 } },
        { name: "empty", value: { kind: "number", number: null } },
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
        {
          id: "b3",
          type: "core/events/v1",
          values: [{ name: "count", number: 3 }, { name: "empty" }],
        },
      ],
      seo: sentSeo,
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
        { kind: "field", blockId: "b2", path: ["text"] },
        { kind: "field", blockId: "b2", path: ["text"] },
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

  it("has the number and the bounds of a number field", async () => {
    const field = {
      name: "count",
      label: "Anzahl",
      kind: "number",
      isRequired: true,
      minimum: 1,
      maximum: 20,
      default: 5,
    };
    const { gateway } = gatewayWith({
      kind: "success",
      data: {
        seo: sentSeo,
        blocks: [
          {
            id: "b1",
            type: "core/events/v1",
            values: [{ name: "count", number: 3 }],
          },
        ],
        blockTypes: [
          {
            type: "core/events/v1",
            label: "Veranstaltungen",
            fields: [{ ...field, maxLength: null }],
          },
        ],
      },
    });
    await expect(gateway.page("p-1", signal)).resolves.toMatchObject({
      data: {
        blocks: [
          {
            values: [{ name: "count", value: { kind: "number", number: 3 } }],
          },
        ],
        blockTypes: [{ fields: [field] }],
      },
    });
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

describe("the values of a block", () => {
  const named: RevisionDraft["blocks"][number]["values"] = [
    { name: "layout", value: { kind: "choice", choice: "centered" } },
    {
      name: "link",
      value: {
        kind: "link",
        label: "Mehr",
        target: { kind: "address", url: "https://verein.example" },
      },
    },
    {
      name: "images",
      value: {
        kind: "list",
        entries: [
          {
            id: "0",
            values: [
              {
                name: "image",
                value: {
                  kind: "image",
                  imageId: "i-1",
                  alt: "Haus",
                  isDecorative: false,
                },
              },
            ],
          },
        ],
      },
    },
  ];
  const sent = [
    { name: "layout", choice: "centered" },
    {
      name: "link",
      link: { label: "Mehr", pageId: null, url: "https://verein.example" },
    },
    {
      name: "images",
      list: [
        {
          values: [
            {
              name: "image",
              image: { id: "i-1", alt: "Haus", isDecorative: false },
            },
          ],
        },
      ],
    },
  ];
  const block = { id: "b1", type: "core/x/v1" };

  it("are sent and received in the same form", async () => {
    const saving = gatewayWith({
      kind: "success",
      data: { latestRevision: 4 },
    });
    await saving.gateway.save({
      ...draft,
      blocks: [{ ...block, values: named }],
    });
    expect(saving.call).toHaveBeenCalledWith(
      "v1/website.revisions.save",
      expect.objectContaining({ blocks: [{ ...block, values: sent }] }),
    );
    const { gateway } = gatewayWith({
      kind: "success",
      data: {
        seo: sentSeo,
        blocks: [{ ...block, values: sent }],
        blockTypes: [],
      },
    });
    await expect(gateway.page("p-1", signal)).resolves.toMatchObject({
      data: { seo, blocks: [{ values: named }] },
    });
  });

  it("are named down to the entry of a list", async () => {
    const { gateway } = gatewayWith(
      refused(400, null, ["/blocks/0/values/2/list/0/values/0"]),
    );
    await expect(
      gateway.save({ ...draft, blocks: [{ ...block, values: named }] }),
    ).resolves.toEqual({
      kind: "rejected",
      problems: [
        { kind: "field", blockId: "b1", path: ["images", "0", "image"] },
      ],
    });
  });
});

describe("an image", () => {
  it("stays while pages show it", async () => {
    const remove = (failure: RequestFailure) =>
      gatewayWith(failure).gateway.deleteImage("i-1");
    await expect(remove(refused(422, 10))).resolves.toEqual({ kind: "inUse" });
    await expect(remove(refused(422, 9))).resolves.toEqual({
      kind: "unknownImage",
    });
  });
});
