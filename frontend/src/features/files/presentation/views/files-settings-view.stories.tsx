import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type ActivityItem,
  type FilesSettingsState,
  FilesSettingsView,
} from "./files-settings-view";

const nothing: ActivityItem["detail"] = {
  files: null,
  directories: null,
  previousSize: null,
  size: null,
  to: null,
  groups: [],
};

const entries: readonly ActivityItem[] = [
  {
    id: "a-1",
    occurredAt: "2026-12-20T18:30:00Z",
    person: "Jonas Keller",
    action: "delete",
    path: "/Bierwart/2025",
    detail: { ...nothing, files: 3, directories: 1 },
  },
  {
    id: "a-2",
    occurredAt: "2026-12-19T09:10:00Z",
    person: "Lukas Brandt",
    action: "replace",
    path: "/Kassenwart/Kassenbericht.pdf",
    detail: { ...nothing, previousSize: 12_288, size: 15_360 },
  },
  {
    id: "a-3",
    occurredAt: "2026-12-18T14:00:00Z",
    person: "Anna Schulz",
    action: "move",
    path: "/Vorstand/Protokoll.pdf",
    detail: { ...nothing, to: "/Vorstand/Archiv" },
  },
  {
    id: "a-4",
    occurredAt: "2026-12-17T20:45:00Z",
    person: "Anna Schulz",
    action: "grants",
    path: "/Vorstand",
    detail: {
      ...nothing,
      groups: [
        { name: "Fuchsmajor", before: "read", after: "write" },
        { name: "Senior", before: null, after: "read" },
      ],
    },
  },
  {
    id: "a-5",
    occurredAt: "2026-12-16T03:00:00Z",
    person: null,
    action: "revoke",
    path: "/Bierwart",
    detail: {
      ...nothing,
      groups: [{ name: "", before: "read", after: null }],
    },
  },
];

const loaded: FilesSettingsState = {
  content: {
    kind: "loaded",
    form: {
      retentionMonths: "24",
      retentionError: "none",
      notice: "none",
      saveState: "enabled",
    },
  },
  usage: {
    kind: "loaded",
    roots: [
      { id: "r-1", name: "Bierwart", size: 734_208 },
      { id: "r-2", name: "Kassenwart", size: 52_428_800 },
    ],
    free: { kind: "known", bytes: 12 * 1024 * 1024 * 1024 },
  },
  activity: { kind: "loaded", entries, list: "loaded", more: "available" },
  toast: { kind: "none" },
};

const meta = preview.meta({
  title: "Features/Files/FilesSettings",
  component: FilesSettingsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded,
    onRetentionMonthsChange: fn(),
    onSave: fn(),
    onLoadMore: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    const [field] = canvas.getAllByRole("textbox", {
      name: "Aktivitätsprotokoll aufbewahren",
    });
    await userEvent.type(field as HTMLElement, "0");
    await expect(args.onRetentionMonthsChange).toHaveBeenCalledWith("240");
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    await expect(canvas.getAllByText("50 MB")[0]).toBeVisible();
    await expect(
      canvas.getAllByText("Freier Speicher: 12 GB")[0],
    ).toBeVisible();
  },
});

export const Activity = meta.story({
  play: async ({ args, canvas }) => {
    for (const text of [
      "3 Dateien, 1 Ordner",
      "12 KB → 15 KB",
      "nach /Vorstand/Archiv",
      "Fuchsmajor: Lesen → Schreiben; Senior: kein Zugriff → Lesen",
      "Gelöschte Gruppe: Lesen → kein Zugriff",
      "System",
      "Zugriff entzogen",
    ]) {
      await expect(canvas.getAllByText(text)[0]).toBeVisible();
    }
    const [more] = canvas.getAllByRole("button", { name: "Mehr laden" });
    await userEvent.click(more as HTMLElement);
    await expect(args.onLoadMore).toHaveBeenCalledTimes(1);
  },
});

export const AllLoaded = meta.story({
  args: {
    state: {
      ...loaded,
      usage: { kind: "loaded", roots: [], free: { kind: "unknown" } },
      activity: { kind: "loaded", entries: [], list: "empty", more: "none" },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch keine Änderungen.")[0],
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: "Mehr laden" }),
    ).toEqual([]);
    await expect(canvas.queryAllByText(/Freier Speicher/)).toEqual([]);
  },
});

export const Invalid = meta.story({
  args: {
    state: {
      ...loaded,
      content: {
        kind: "loaded",
        form: {
          retentionMonths: "200",
          retentionError: "invalid",
          notice: "none",
          saveState: "enabled",
        },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Gib eine ganze Zahl von 1 bis 120 an.")[0],
    ).toBeVisible();
  },
});

export const LoadingMore = meta.story({
  args: {
    state: {
      ...loaded,
      activity: { kind: "loaded", entries, list: "loaded", more: "loading" },
    },
  },
});

export const SaveFailed = meta.story({
  args: {
    state: {
      ...loaded,
      content: {
        kind: "loaded",
        form: {
          retentionMonths: "24",
          retentionError: "none",
          notice: "save-failed",
          saveState: "enabled",
        },
      },
      toast: { kind: "saved", key: 1 },
    },
  },
});

export const Failed = meta.story({
  args: {
    state: {
      content: { kind: "failed" },
      usage: { kind: "failed" },
      activity: { kind: "failed" },
      toast: { kind: "none" },
    },
  },
});

export const Loading = meta.story({
  args: {
    state: {
      content: { kind: "loading" },
      usage: { kind: "loading" },
      activity: { kind: "loading" },
      toast: { kind: "none" },
    },
  },
});
