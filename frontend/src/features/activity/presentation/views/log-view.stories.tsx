import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type LogRow, LogView, type LogState } from "./log-view";

const rows: readonly LogRow[] = [
  {
    id: "204",
    time: new Date("2026-12-22T09:41:00+01:00"),
    level: "critical",
    channel: "kernel",
    message: "Request failed",
    actor: { kind: "system" },
  },
  {
    id: "203",
    time: new Date("2026-12-22T09:12:00+01:00"),
    level: "error",
    channel: "mail",
    message: "Mail not delivered",
    actor: { kind: "user", id: "3f1c2a9e-0000-4000-8000-000000000001" },
  },
  {
    id: "198",
    time: new Date("2026-12-21T18:03:00+01:00"),
    level: "warning",
    channel: "access",
    message: "Permission denied",
    actor: { kind: "user", id: "3f1c2a9e-0000-4000-8000-000000000002" },
  },
  {
    id: "190",
    time: new Date("2026-12-21T07:30:00+01:00"),
    level: "notice",
    channel: "packages",
    message: "Update check found no update",
    actor: { kind: "system" },
  },
];

const loaded = (
  more: "none" | "available" | "loading" | "failed",
): LogState => ({
  list: { kind: "loaded", rows, more },
});

const meta = preview.meta({
  title: "Features/Activity/Log",
  component: LogView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded("available"),
    onRefresh: fn(),
    onRetry: fn(),
    onLoadMore: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      level: 1,
      name: "Protokoll",
    })) {
      await expect(heading).toBeVisible();
    }
    await expect(canvas.getAllByText("Kritisch")[0]).toBeVisible();
    await expect(canvas.getAllByText("Warnung")[0]).toBeVisible();
    await expect(canvas.getAllByText("System")[0]).toBeVisible();
    await expect(
      canvas.getAllByText("3f1c2a9e-0000-4000-8000-000000000001")[0],
    ).toBeVisible();
    await expect(canvas.getAllByText("4 Einträge geladen")[0]).toBeVisible();
    const [more] = canvas.getAllByRole("button", { name: "Ältere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
    const [refresh] = canvas.getAllByRole("button", { name: "Aktualisieren" });
    await userEvent.click(refresh as HTMLElement);
    await expect(args.onRefresh).toHaveBeenCalledTimes(1);
  },
});

export const AllLoaded = meta.story({
  args: { state: loaded("none") },
  play: async ({ canvas }) => {
    await expect(
      canvas.queryAllByRole("button", { name: "Ältere laden" }),
    ).toHaveLength(0);
    await expect(canvas.getAllByText("4 Einträge geladen")[0]).toBeVisible();
  },
});

export const LoadingOlder = meta.story({
  args: { state: loaded("loading") },
  play: async ({ canvas }) => {
    for (const button of canvas.getAllByRole("button", {
      name: "Ältere laden",
    })) {
      await expect(button).toHaveAttribute("aria-disabled", "true");
    }
  },
});

export const OlderFailed = meta.story({
  args: { state: loaded("failed") },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Ältere Einträge konnten nicht geladen werden.")[0],
    ).toBeVisible();
    const [more] = canvas.getAllByRole("button", { name: "Ältere laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
  },
});

export const Loading = meta.story({
  args: { state: { list: { kind: "loading" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
    await expect(
      canvas.queryAllByRole("button", { name: "Ältere laden" }),
    ).toHaveLength(0);
  },
});

export const Empty = meta.story({
  args: { state: { list: { kind: "empty" } } },
  play: async ({ canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Keine Einträge für diesen Filter.",
    })) {
      await expect(heading).toBeVisible();
    }
    await expect(canvas.queryAllByText(/geladen/)).toHaveLength(0);
  },
});

export const Failed = meta.story({
  args: { state: { list: { kind: "failed", retry: "enabled" } } },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Das Protokoll konnte nicht geladen werden.")[0],
    ).toBeVisible();
    const [retry] = canvas.getAllByRole("button", { name: "Erneut versuchen" });
    await userEvent.click(retry as HTMLElement);
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
});
