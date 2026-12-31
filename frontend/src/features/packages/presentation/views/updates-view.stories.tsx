import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type InstallStage,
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

type LoadedState = Extract<UpdatesState, { readonly kind: "loaded" }>;

const loaded = (
  change: Partial<UpdatesPage>,
  actions: Partial<Omit<LoadedState, "kind" | "page">> = {},
): UpdatesState => ({
  kind: "loaded",
  page: { ...page, ...change },
  notice: "none",
  check: "enabled",
  confirmation: "closed",
  ...actions,
});

const available = {
  status: { kind: "available", ...update, mode: "automatic" },
} as const satisfies Partial<UpdatesPage>;

const installing = (stage: InstallStage): UpdatesState =>
  loaded({ status: { kind: "installing", stage, ...update } });

/** Presses the first button of the name, as each theme shows one. */
async function press(
  canvas: ReturnType<typeof within>,
  name: string,
): Promise<void> {
  const [button] = canvas.getAllByRole("button", { name });
  if (button === undefined) {
    throw new Error(`The button ${name} is missing.`);
  }
  await userEvent.click(button);
}

const meta = preview.meta({
  title: "Features/Packages/UpdatesView",
  component: UpdatesView,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    state: loaded({}),
    onRetry: fn(),
    onCheck: fn(),
    onInstall: fn(),
    onInstallConfirm: fn(),
    onInstallCancel: fn(),
    logHref: "#log",
  },
});

export const UpToDate = meta.story({
  play: async ({ args, canvas }) => {
    const [log] = canvas.getAllByRole("link", {
      name: "Technisches Protokoll",
    });
    await expect(log).toHaveAttribute("href", "#log");
    await press(canvas, "Nach Updates suchen");
    await expect(args.onCheck).toHaveBeenCalledTimes(1);
  },
});

export const AvailableAutomatic = meta.story({
  args: {
    state: loaded(available),
  },
  play: async ({ args, canvas }) => {
    const [changes] = canvas.getAllByRole("link", {
      name: "Änderungen ansehen",
    });
    await expect(changes).toHaveAttribute("href", update.changesUrl);
    await press(canvas, "Installieren");
    await expect(args.onInstall).toHaveBeenCalledTimes(1);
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

export const Checking = meta.story({
  args: { state: loaded({}, { check: "pending" }) },
  play: async ({ args, canvas }) => {
    await press(canvas, "Nach Updates suchen");
    await expect(args.onCheck).not.toHaveBeenCalled();
  },
});

export const CheckBusy = meta.story({
  args: { state: loaded({}, { notice: "busy" }) },
});

export const CheckNotPossible = meta.story({
  args: { state: loaded({}, { notice: "checkFailed" }) },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Die Suche nach Updates ist fehlgeschlagen.",
    );
  },
});

export const Confirming = meta.story({
  parameters: { overlay: true },
  args: { state: loaded(available, { confirmation: "open" }) },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const [dialog] = await body.findAllByRole("alertdialog", {
      name: "Version 1.5.0 installieren?",
    });
    if (dialog === undefined) {
      throw new Error("The dialog is missing.");
    }
    const question = within(dialog);
    await expect(question.getByText("1.4.2")).toBeVisible();
    await expect(question.getByText("1.5.0")).toBeVisible();
    await expect(
      question.getByRole("link", { name: /Auf GitHub ansehen/ }),
    ).toHaveAttribute("href", update.changesUrl);
    await press(question, "Installieren");
    await expect(args.onInstallConfirm).toHaveBeenCalledTimes(1);
    await press(question, "Abbrechen");
    await expect(args.onInstallCancel).toHaveBeenCalledTimes(1);
  },
});

export const Starting = meta.story({
  parameters: { overlay: true },
  args: { state: loaded(available, { confirmation: "pending" }) },
});

export const Superseded = meta.story({
  args: { state: loaded(available, { notice: "superseded" }) },
});

export const InstallNotPossible = meta.story({
  args: { state: loaded(available, { notice: "installFailed" }) },
});

export const Preparing = meta.story({
  args: { state: installing("preparing") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("status")[0]).toHaveTextContent(
      "Du kannst diese Seite schließen.",
    );
    await expect(
      canvas.queryByRole("button", { name: "Nach Updates suchen" }),
    ).toBeNull();
  },
});

export const Paused = meta.story({
  args: { state: installing("paused") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("status")[0]).toHaveTextContent(
      "Die Website ist kurz pausiert",
    );
  },
});

export const Finished = meta.story({
  args: { state: installing("finished") },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("status")[0]).toHaveTextContent(
      "Das Update ist fertig.",
    );
  },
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
  play: async ({ args, canvas }) => {
    await expect(canvas.getAllByText("Nicht von selbst")[0]).toBeVisible();
    await press(canvas, "Erneut versuchen");
    await expect(args.onInstall).toHaveBeenCalledTimes(1);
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
