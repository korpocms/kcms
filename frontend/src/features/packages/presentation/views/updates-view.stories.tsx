import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type UpdatesPage,
  type UpdatesState,
  type UpdatesStatus,
  UpdatesView,
} from "./updates-view";

const page: UpdatesPage = {
  status: { kind: "upToDate" },
  installed: { kind: "release", version: "1.4.2" },
  mode: "automatic",
  lastCheck: { kind: "succeeded", at: new Date(2026, 11, 31, 11, 0) },
  lastCompleted: {
    kind: "completed",
    version: "1.4.2",
    at: new Date(2026, 11, 18, 4, 12),
  },
};

const update = {
  version: "1.5.0",
  changesUrl: "https://github.com/korpocms/kcms/compare/v1.4.2...v1.5.0",
} as const;

const failure = {
  kind: "failed",
  ...update,
  reason: "migrate",
  detail: "migrate: The core migrations failed: MigrationFailed.",
  at: new Date(2026, 11, 31, 11, 5),
  retry: { kind: "at", time: new Date(2026, 11, 31, 12, 5) },
} as const satisfies UpdatesStatus;

const loaded = (change: Partial<UpdatesPage>): UpdatesState => ({
  kind: "loaded",
  page: { ...page, ...change },
});

const meta = preview.meta({
  title: "Features/Packages/UpdatesView",
  component: UpdatesView,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    state: loaded({}),
    onRetry: fn(),
    logHref: "#log",
  },
});

export const UpToDate = meta.story({
  play: async ({ canvas }) => {
    const [log] = canvas.getAllByRole("link", {
      name: "Technisches Protokoll",
    });
    await expect(log).toHaveAttribute("href", "#log");
  },
});

export const AvailableAutomatic = meta.story({
  args: {
    state: loaded({
      status: { kind: "available", ...update, mode: "automatic" },
    }),
  },
  play: async ({ canvas }) => {
    const [changes] = canvas.getAllByRole("link", {
      name: "Änderungen ansehen",
    });
    await expect(changes).toHaveAttribute("href", update.changesUrl);
  },
});

export const AvailableManual = meta.story({
  args: {
    state: loaded({
      status: { kind: "available", ...update, mode: "manual" },
      mode: "manual",
    }),
  },
});

export const Waiting = meta.story({
  args: {
    state: loaded({ status: { kind: "waiting", ...update }, mode: "manual" }),
  },
});

export const Preparing = meta.story({
  args: { state: loaded({ status: { kind: "preparing", ...update } }) },
});

export const Unsuitable = meta.story({
  args: {
    state: loaded({
      status: {
        kind: "unsuitable",
        ...update,
        php: { kind: "minimum", version: "8.6" },
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Sie braucht PHP 8.6 oder neuer.")[0],
    ).toBeVisible();
  },
});

export const FailedWithRetry = meta.story({
  args: { state: loaded({ status: failure }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Die Datenbank konnte nicht angepasst werden.")[0],
    ).toBeVisible();
    const [text] = canvas.getAllByText(failure.detail);
    await expect(text).not.toBeVisible();
    const [details] = canvas.getAllByRole("button", { name: "Details" });
    if (details === undefined) {
      throw new Error("The details of the failure are missing.");
    }
    await userEvent.click(details);
    await expect(text).toBeVisible();
  },
});

export const GaveUp = meta.story({
  args: {
    state: loaded({
      status: {
        ...failure,
        reason: "activate",
        detail: "verify: The API operation v1/session.get answered 500.",
        retry: { kind: "none" },
      },
    }),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Nicht von selbst")[0]).toBeVisible();
  },
});

export const NeverChecked = meta.story({
  args: {
    state: loaded({
      status: { kind: "neverChecked" },
      lastCheck: { kind: "never" },
      lastCompleted: { kind: "none" },
    }),
  },
});

export const LastCheckFailed = meta.story({
  args: {
    state: loaded({
      status: { kind: "checkFailed" },
      lastCheck: { kind: "failed", at: new Date(2026, 11, 31, 11, 0) },
    }),
  },
});

export const DevelopmentVersion = meta.story({
  args: {
    state: loaded({
      status: { kind: "development" },
      installed: { kind: "development" },
      lastCompleted: { kind: "none" },
    }),
  },
});

export const Loading = meta.story({ args: { state: { kind: "loading" } } });

export const LoadFailed = meta.story({
  args: { state: { kind: "failed", retry: "enabled" } },
  play: async ({ args, canvas }) => {
    const [retry] = canvas.getAllByRole("button", { name: "Erneut versuchen" });
    if (retry === undefined) {
      throw new Error("The retry button is missing.");
    }
    await userEvent.click(retry);
    await expect(args.onRetry).toHaveBeenCalled();
  },
});
