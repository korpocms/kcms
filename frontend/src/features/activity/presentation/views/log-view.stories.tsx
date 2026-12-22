import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type LogFilterBar,
  type LogRow,
  LogView,
  type LogState,
} from "./log-view";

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

/** The default filter: warnings and worse of the last seven days. */
const defaultFilter: LogFilterBar = {
  minLevel: "warning",
  channel: "",
  channels: ["access", "http", "kernel", "mail", "packages"],
  from: "2026-12-15",
  to: "",
  correlation: "",
  correlationError: "none",
};

const allSet: LogFilterBar = {
  ...defaultFilter,
  minLevel: "error",
  channel: "mail",
  from: "2026-12-01",
  to: "2026-12-21",
  correlation: "0123456789abcdef0123456789abcdef",
};

const loaded = (
  more: "none" | "available" | "loading" | "failed",
  filter: LogFilterBar = defaultFilter,
): LogState => ({
  filter,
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
    onMinLevelChange: fn(),
    onChannelChange: fn(),
    onFromChange: fn(),
    onToChange: fn(),
    onCorrelationChange: fn(),
    onReset: fn(),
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
  args: { state: { filter: defaultFilter, list: { kind: "loading" } } },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
    await expect(
      canvas.queryAllByRole("button", { name: "Ältere laden" }),
    ).toHaveLength(0);
  },
});

export const Empty = meta.story({
  args: { state: { filter: allSet, list: { kind: "empty" } } },
  play: async ({ args, canvas }) => {
    for (const heading of canvas.getAllByRole("heading", {
      name: "Keine Einträge für diesen Filter.",
    })) {
      await expect(heading).toBeVisible();
    }
    await expect(canvas.queryAllByText(/geladen/)).toHaveLength(0);
    // One reset in the filter bar, one in the empty state, per theme.
    const resets = canvas.getAllByRole("button", { name: "Zurücksetzen" });
    await userEvent.click(resets[1] as HTMLElement);
    await expect(args.onReset).toHaveBeenCalledTimes(1);
  },
});

export const Failed = meta.story({
  args: {
    state: {
      filter: defaultFilter,
      list: { kind: "failed", retry: "enabled" },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText("Das Protokoll konnte nicht geladen werden.")[0],
    ).toBeVisible();
    const [retry] = canvas.getAllByRole("button", { name: "Erneut versuchen" });
    await userEvent.click(retry as HTMLElement);
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
  },
});

export const FilterDefault = meta.story({
  play: async ({ args, canvas }) => {
    const [level] = canvas.getAllByRole("combobox", { name: "Stufe ab" });
    await expect(level).toHaveValue("warning");
    await expect(
      Array.from((level as HTMLSelectElement).options, (option) => option.text),
    ).toEqual([
      "Debug",
      "Info",
      "Hinweis",
      "Warnung",
      "Fehler",
      "Kritisch",
      "Alarm",
      "Notfall",
    ]);
    const [channel] = canvas.getAllByRole("combobox", { name: "Kanal" });
    await expect(channel).toHaveValue("");
    await expect(
      Array.from(
        (channel as HTMLSelectElement).options,
        (option) => option.text,
      ),
    ).toEqual(["Alle Kanäle", "access", "http", "kernel", "mail", "packages"]);
    for (const group of canvas.getAllByRole("group", { name: "Von" })) {
      await expect(group).toHaveTextContent("15.12.2026");
    }
    const [correlation] = canvas.getAllByRole("textbox", {
      name: "Korrelations-ID",
    });
    await expect(correlation).toHaveValue("");
    await expect(correlation).not.toHaveAttribute("aria-invalid", "true");

    await userEvent.selectOptions(level as HTMLElement, "error");
    await expect(args.onMinLevelChange).toHaveBeenCalledWith("error");
    await userEvent.selectOptions(channel as HTMLElement, "mail");
    await expect(args.onChannelChange).toHaveBeenCalledWith("mail");
    // The first calendar button belongs to Von, which shows December.
    const [calendar] = canvas.getAllByRole("button", { name: /Kalender/ });
    await userEvent.click(calendar as HTMLElement);
    const calendarDialog = await screen.findByRole("dialog");
    await userEvent.click(
      within(calendarDialog).getByRole("button", {
        name: /\b1\. Dezember 2026/,
      }),
    );
    await expect(args.onFromChange).toHaveBeenCalledWith("2026-12-01");
    await userEvent.type(correlation as HTMLElement, "a");
    await expect(args.onCorrelationChange).toHaveBeenLastCalledWith("a");
    const [reset] = canvas.getAllByRole("button", { name: "Zurücksetzen" });
    await userEvent.click(reset as HTMLElement);
    await expect(args.onReset).toHaveBeenCalledTimes(1);
  },
});

export const FilterAllSet = meta.story({
  args: { state: loaded("none", allSet) },
  play: async ({ canvas }) => {
    const [level] = canvas.getAllByRole("combobox", { name: "Stufe ab" });
    await expect(level).toHaveValue("error");
    const [channel] = canvas.getAllByRole("combobox", { name: "Kanal" });
    await expect(channel).toHaveValue("mail");
    for (const group of canvas.getAllByRole("group", { name: "Von" })) {
      await expect(group).toHaveTextContent("01.12.2026");
    }
    for (const group of canvas.getAllByRole("group", { name: "Bis" })) {
      await expect(group).toHaveTextContent("21.12.2026");
    }
    const [correlation] = canvas.getAllByRole("textbox", {
      name: "Korrelations-ID",
    });
    await expect(correlation).toHaveValue("0123456789abcdef0123456789abcdef");
  },
});

export const FilterInvalidCorrelation = meta.story({
  args: {
    state: loaded("none", {
      ...defaultFilter,
      correlation: "0123-xyz",
      correlationError: "malformed",
    }),
  },
  play: async ({ canvas }) => {
    for (const field of canvas.getAllByRole("textbox", {
      name: "Korrelations-ID",
    })) {
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toHaveAccessibleDescription(
        "32 Zeichen aus 0–9 und a–f",
      );
    }
  },
});

export const FilterChannelsLoading = meta.story({
  args: {
    state: {
      filter: { ...defaultFilter, channels: [] },
      list: { kind: "loading" },
    },
  },
  play: async ({ canvas }) => {
    for (const channel of canvas.getAllByRole("combobox", { name: "Kanal" })) {
      await expect(channel).toHaveValue("");
      await expect(
        Array.from(
          (channel as HTMLSelectElement).options,
          (option) => option.text,
        ),
      ).toEqual(["Alle Kanäle"]);
    }
  },
});
