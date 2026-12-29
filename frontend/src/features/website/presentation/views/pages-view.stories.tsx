import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type CreateForm, type PageRow, PagesView } from "./pages-view";

const pages: readonly PageRow[] = [
  {
    id: "p-1",
    title: "Willkommen",
    address: "/start",
    place: "homepage",
    status: "published",
    savedAt: new Date("2026-12-20T10:00:00Z"),
  },
  {
    id: "p-2",
    title: "Unser Haus",
    address: "/unser-haus",
    place: "page",
    status: "changed",
    savedAt: new Date("2026-12-28T18:30:00Z"),
  },
  {
    id: "p-3",
    title: "Geschichte",
    address: "/geschichte",
    place: "page",
    status: "draft",
    savedAt: new Date("2026-12-29T08:15:00Z"),
  },
];

const form: CreateForm = {
  title: "Unser Garten",
  titleError: "none",
  slug: "unser-garten",
  slugError: "none",
  notice: "none",
  saveState: "enabled",
};

const meta = preview.meta({
  title: "Features/Website/Pages",
  component: PagesView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: { list: { kind: "loaded", pages }, create: { kind: "closed" } },
    pageHref: (id: string) => `/app/pages/${id}`,
    site: { kind: "shown", onNavigation: fn(), onSettings: fn() },
    onCreateOpen: fn(),
    onCreateClose: fn(),
    onTitleChange: fn(),
    onSlugChange: fn(),
    onCreate: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "Unser Haus" })[0],
    ).toHaveAttribute("href", "/app/pages/p-2");
    const [create] = canvas.getAllByRole("button", { name: "Seite anlegen" });
    await userEvent.click(create as HTMLElement);
    await expect(args.onCreateOpen).toHaveBeenCalledTimes(1);
  },
});

/** The list for someone who may edit but not publish. */
export const Editor = meta.story({
  args: { site: { kind: "hidden" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByText("Navigation")).toHaveLength(0);
  },
});

export const Loading = meta.story({
  args: { state: { list: { kind: "loading" }, create: { kind: "closed" } } },
});

export const Empty = meta.story({
  args: { state: { list: { kind: "empty" }, create: { kind: "closed" } } },
});

export const Failed = meta.story({
  args: { state: { list: { kind: "failed" }, create: { kind: "closed" } } },
});

export const Creating = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      list: { kind: "loaded", pages },
      create: { kind: "open", form },
    },
  },
});

export const CreatingRefused = meta.story({
  parameters: { overlay: true },
  args: {
    state: {
      list: { kind: "loaded", pages },
      create: {
        kind: "open",
        form: { ...form, slug: "app", slugError: "reserved" },
      },
    },
  },
});
