import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type LogDetailItem,
  type LogExportState,
  type LogFilterBar,
  type LogRow,
  LogView,
  type LogState,
} from "./log-view";

const CORRELATION = "9f3c2a714b8e4d2aa6f01c5e7b2d9a40";

const CONTEXT = JSON.stringify(
  { route: "/members", method: "GET", status: 403 },
  null,
  2,
);

const PARAMS = JSON.stringify({ to: "anna@example.org", attempt: 3 }, null, 2);

const EXPIRES = new Date("2027-03-22T09:12:00+01:00");

/** The details every entry has: correlation, expiry, and context. */
const baseDetail = (
  ...middle: readonly LogDetailItem[]
): readonly LogDetailItem[] => [
  { kind: "correlation", id: CORRELATION },
  ...middle,
  { kind: "expiresAt", time: EXPIRES },
  { kind: "context", context: CONTEXT },
];

const rows: readonly LogRow[] = [
  {
    id: "204",
    time: new Date("2026-12-22T09:41:00+01:00"),
    level: "critical",
    channel: "kernel",
    message: "Request failed",
    actor: { kind: "system" },
    detail: baseDetail(),
  },
  {
    id: "203",
    time: new Date("2026-12-22T09:12:00+01:00"),
    level: "error",
    channel: "mail",
    message: "Mail not delivered",
    actor: { kind: "user", name: "Anna Alt", shortId: "3f1c…0001" },
    detail: baseDetail(
      {
        kind: "actor",
        actor: { kind: "user", name: "Anna Alt", shortId: "3f1c…0001" },
      },
      { kind: "event", event: "mail.failed" },
      { kind: "params", params: PARAMS },
    ),
  },
  {
    id: "198",
    time: new Date("2026-12-21T18:03:00+01:00"),
    level: "warning",
    channel: "access",
    message: "Permission denied",
    actor: { kind: "deleted", shortId: "b41e…9a07" },
    detail: baseDetail({
      kind: "actor",
      actor: { kind: "deleted", shortId: "b41e…9a07" },
    }),
  },
  {
    id: "190",
    time: new Date("2026-12-21T07:30:00+01:00"),
    level: "notice",
    channel: "packages",
    message: "Update check found no update",
    actor: { kind: "system" },
    detail: baseDetail(),
  },
];

/** The rows as they come when the names of the users could not be read. */
const unnamedRows: readonly LogRow[] = rows.map((row) => {
  if (row.actor.kind === "system") {
    return row;
  }
  const actor = { kind: "unnamed", shortId: row.actor.shortId } as const;
  return {
    ...row,
    actor,
    detail: row.detail.map(
      (item): LogDetailItem =>
        item.kind === "actor" ? { kind: "actor", actor } : item,
    ),
  };
});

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

/** The export menu closed, before any download. */
const idleExport: LogExportState = {
  menu: { kind: "closed" },
  summary: {
    minLevel: "warning",
    channel: { kind: "all" },
    range: { kind: "since", from: new Date(2026, 11, 15) },
  },
  result: { kind: "none" },
};

const loaded = (
  more: "none" | "available" | "loading" | "failed",
  filter: LogFilterBar = defaultFilter,
  expanded: readonly string[] = [],
): LogState => ({
  filter,
  export: idleExport,
  list: { kind: "loaded", rows, more, expanded, notice: "none" },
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
    onExpandedChange: fn(),
    onShowRequest: fn(),
    onExportOpen: fn(),
    onExportClose: fn(),
    onExportDownload: fn(),
    onExportNarrow: fn(),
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
    await expect(canvas.getAllByText("Anna Alt")[0]).toBeVisible();
    await expect(canvas.getAllByText("Gelöschter Benutzer")[0]).toBeVisible();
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
  args: {
    state: {
      filter: defaultFilter,
      export: idleExport,
      list: { kind: "loading" },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Wird geladen …")[0]).toBeInTheDocument();
    await expect(
      canvas.queryAllByRole("button", { name: "Ältere laden" }),
    ).toHaveLength(0);
  },
});

export const Empty = meta.story({
  args: {
    state: { filter: allSet, export: idleExport, list: { kind: "empty" } },
  },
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
      export: idleExport,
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
      export: idleExport,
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

/**
 * An expanded activity entry: its correlation ID with the button that
 * shows the whole request, its user with the short ID, event,
 * parameters, expiry, and context with its copy button.
 */
export const ExpandedActivity = meta.story({
  args: { state: loaded("none", defaultFilter, ["203"]) },
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText(CORRELATION)[0]).toBeVisible();
    await expect(canvas.getAllByText("3f1c…0001")[0]).toBeVisible();
    await expect(canvas.getAllByText("mail.failed")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("figure", { name: "Parameter" }),
    ).toHaveLength(2);
    await expect(
      canvas.getAllByRole("figure", { name: "Kontext" }),
    ).toHaveLength(2);
    await expect(canvas.getAllByText("22. März 2027")[0]).toBeVisible();
    await expect(
      canvas.getAllByRole("button", { name: "JSON kopieren" }),
    ).toHaveLength(2);
    const [show] = canvas.getAllByRole("button", {
      name: "Ganze Anfrage zeigen",
    });
    await userEvent.click(show as HTMLElement);
    await expect(args.onShowRequest).toHaveBeenCalledWith(CORRELATION);
  },
});

/**
 * An expanded entry of a deleted user: no name, the short ID, and no
 * event or parameters.
 */
export const ExpandedDeletedUser = meta.story({
  args: { state: loaded("none", defaultFilter, ["198"]) },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("b41e…9a07")[0]).toBeVisible();
    await expect(canvas.queryAllByText("Ereignis")).toHaveLength(0);
    await expect(
      canvas.queryAllByRole("figure", { name: "Parameter" }),
    ).toHaveLength(0);
  },
});

/** An expanded entry of the system has no Auslöser among its details. */
export const ExpandedSystem = meta.story({
  args: { state: loaded("none", defaultFilter, ["204"]) },
  play: async ({ canvas }) => {
    // Only the column heading, once per theme.
    await expect(canvas.getAllByText("Auslöser")).toHaveLength(2);
    await expect(canvas.getAllByText(CORRELATION)[0]).toBeVisible();
  },
});

/**
 * The names of the users could not be read: a notice says so, and users
 * appear with their short ID instead of as deleted.
 */
export const NamesUnavailable = meta.story({
  args: {
    state: {
      filter: defaultFilter,
      export: idleExport,
      list: {
        kind: "loaded",
        rows: unnamedRows,
        more: "none",
        expanded: ["203"],
        notice: "namesUnavailable",
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Namen konnten nicht geladen werden; Benutzer werden mit ihrer ID gezeigt.",
      )[0],
    ).toBeVisible();
    await expect(canvas.queryAllByText("Gelöschter Benutzer")).toHaveLength(0);
    await expect(canvas.queryAllByText("Anna Alt")).toHaveLength(0);
    await expect(canvas.getAllByText("b41e…9a07")[0]).toBeVisible();
  },
});

/** The export menu of a filter with every value set. */
const openExport = (
  download: "enabled" | "pending",
  failed: boolean,
): LogState => ({
  ...loaded("none", allSet),
  export: {
    menu: { kind: "open", download, failed },
    summary: {
      minLevel: "error",
      channel: { kind: "one", name: "mail" },
      range: {
        kind: "between",
        from: new Date(2026, 11, 1),
        to: new Date(2026, 11, 21),
      },
    },
    result: { kind: "none" },
  },
});

/**
 * The export menu names the filter, the format, and that users appear
 * by ID only; Herunterladen starts the download, Abbrechen closes it.
 */
export const ExportMenu = meta.story({
  args: { state: openExport("enabled", false) },
  play: async ({ args }) => {
    const [dialog] = await screen.findAllByRole("dialog", {
      name: "Protokoll exportieren",
    });
    const menu = within(dialog as HTMLElement);
    await expect(menu.getByText("ab Fehler")).toBeVisible();
    await expect(menu.getByText("mail")).toBeVisible();
    await expect(
      menu.getByText("1. Dezember 2026 – 21. Dezember 2026"),
    ).toBeVisible();
    await expect(
      menu.getByText(
        "JSON Lines · ein Eintrag pro Zeile · höchstens 10.000 Einträge oder 20 MB",
      ),
    ).toBeVisible();
    await expect(
      menu.getByText("Benutzer stehen nur als ID in der Datei, ohne Namen."),
    ).toBeVisible();
    await userEvent.click(menu.getByRole("button", { name: "Herunterladen" }));
    await expect(args.onExportDownload).toHaveBeenCalledTimes(1);
    await userEvent.click(menu.getByRole("button", { name: "Abbrechen" }));
    await expect(args.onExportClose).toHaveBeenCalled();
  },
});

/** The header offers the export next to the refresh. */
export const ExportAction = meta.story({
  play: async ({ args, canvas }) => {
    const [open] = canvas.getAllByRole("button", { name: "Exportieren" });
    await userEvent.click(open as HTMLElement);
    await expect(args.onExportOpen).toHaveBeenCalledTimes(1);
  },
});

/** A failed download keeps the menu open with a notice. */
export const ExportFailed = meta.story({
  args: { state: openExport("enabled", true) },
  play: async ({ args }) => {
    const [dialog] = await screen.findAllByRole("dialog", {
      name: "Protokoll exportieren",
    });
    const menu = within(dialog as HTMLElement);
    await expect(menu.getByText("Export fehlgeschlagen")).toBeVisible();
    await userEvent.click(menu.getByRole("button", { name: "Herunterladen" }));
    await expect(args.onExportDownload).toHaveBeenCalledTimes(1);
  },
});

/** While the file downloads, its button is pending. */
export const ExportDownloading = meta.story({
  args: { state: openExport("pending", false) },
  play: async () => {
    const [dialog] = await screen.findAllByRole("dialog", {
      name: "Protokoll exportieren",
    });
    await expect(
      within(dialog as HTMLElement).getByRole("button", {
        name: "Herunterladen",
      }),
    ).toHaveAttribute("aria-disabled", "true");
  },
});

/** A complete export names how many entries the file holds. */
export const ExportComplete = meta.story({
  args: {
    state: {
      ...loaded("none"),
      export: { ...idleExport, result: { kind: "complete", entries: 1234 } },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Export vollständig: 1.234 Einträge heruntergeladen.",
      )[0],
    ).toBeVisible();
  },
});

/**
 * A cut export names the time of its oldest entry and offers to end the
 * range on that day.
 */
export const ExportCutOff = meta.story({
  args: {
    state: {
      ...loaded("none"),
      export: {
        ...idleExport,
        result: { kind: "cutOff", until: new Date(2026, 11, 18, 14, 5) },
      },
    },
  },
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText(
        /^Export gekürzt: Die Datei enthält die neuesten Einträge bis 18\. Dezember 2026 um 14:05\./,
      )[0],
    ).toBeVisible();
    const [narrow] = canvas.getAllByRole("button", {
      name: "Zeitraum bis 18. Dezember 2026 setzen",
    });
    await userEvent.click(narrow as HTMLElement);
    await expect(args.onExportNarrow).toHaveBeenCalledTimes(1);
  },
});
