import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  createReadCache,
  ReadCacheProvider,
} from "../../../../core/query/public-api/read-cache";
import type {
  ActivityFacade,
  ActivityLogEntry,
  ActivityLogFilter,
} from "../../domain/public-api/activity-facade";
import { ActivityFacadeProvider } from "./activity-facade-context";
import { LogScreen } from "./log-screen";

const CORRELATION = "9f3c2a714b8e4d2aa6f01c5e7b2d9a40";

const entry: ActivityLogEntry = {
  id: 203,
  time: new Date("2026-12-22T09:12:00+01:00"),
  level: "error",
  channel: "mail",
  message: "Mail not delivered",
  context: JSON.stringify({ route: "/members", status: 403 }, null, 2),
  event: "mail.failed",
  params: JSON.stringify({ attempt: 3 }, null, 2),
  actor: { id: "3f1c2a9e-0000-4000-8000-000000000001", name: "Anna Alt" },
  correlation: CORRELATION,
  expiresAt: new Date("2027-03-22T09:12:00+01:00"),
};

/** Reads a log that holds the one entry above. */
const log = fn<ActivityFacade["log"]>(async () => ({
  kind: "success",
  data: { entries: [entry], next: null, namesUnavailable: false },
}));

/** A facade whose log holds the one entry above. */
const facade: ActivityFacade = {
  log,
  channels: async () => ({ kind: "success", data: ["mail"] }),
  // A cut export whose oldest entry is from 18 December.
  export: fn<ActivityFacade["export"]>(async () => ({
    kind: "success",
    data: {
      blob: new Blob([""], { type: "application/x-ndjson" }),
      fileName: "kcms-log-20261215-20261222.jsonl",
      entries: 0,
      cutOffAt: new Date(2026, 11, 18, 14, 5),
    },
  })),
};

/**
 * Waits until the log was read with a filter that passes check, and
 * fails with the filters it was read with otherwise.
 */
async function expectLogRead(
  check: (filter: ActivityLogFilter) => boolean,
): Promise<void> {
  await waitFor(() =>
    expect(log.mock.calls.map(([filter]) => filter)).toContainEqual(
      expect.toSatisfy(check),
    ),
  );
}

const MINUTE_MS = 60_000;

const cache = createReadCache();

const meta = preview.meta({
  title: "Features/Activity/LogScreen",
  component: LogScreen,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: { search: {}, onSearchChange: fn() },
  decorators: [
    (Story) => (
      <ReadCacheProvider cache={cache}>
        <ActivityFacadeProvider facade={facade}>
          <Story />
        </ActivityFacadeProvider>
      </ReadCacheProvider>
    ),
  ],
});

/**
 * Expanding an entry and choosing to show the whole request filters the
 * log by its correlation ID, at every level and on every day.
 */
export const ShowWholeRequest = meta.story({
  play: async ({ args, canvas }) => {
    const [toggle] = await canvas.findAllByRole("button", {
      name: /^Erweitern/,
    });
    await userEvent.click(toggle as HTMLElement);
    const [show] = await canvas.findAllByRole("button", {
      name: "Ganze Anfrage zeigen",
    });
    await userEvent.click(show as HTMLElement);
    await waitFor(() =>
      expect(args.onSearchChange).toHaveBeenCalledWith({
        correlation: CORRELATION,
        minLevel: "debug",
        range: "all",
      }),
    );
  },
});

/**
 * Herunterladen in the export menu exports the filter of the page; the
 * cut file offers to end the range a second after its oldest entry,
 * from the start of the times shown, which changes the filter to that
 * exact range.
 */
export const ExportCutOff = meta.story({
  play: async ({ args, canvas }) => {
    const [open] = await canvas.findAllByRole("button", {
      name: "Exportieren",
    });
    await userEvent.click(open as HTMLElement);
    const [dialog] = await screen.findAllByRole("dialog", {
      name: "Protokoll exportieren",
    });
    await userEvent.click(
      within(dialog as HTMLElement).getByRole("button", {
        name: "Herunterladen",
      }),
    );
    await waitFor(() =>
      expect(facade.export).toHaveBeenCalledWith(
        expect.objectContaining({ minLevel: "warning", channel: null }),
      ),
    );
    const [narrow] = await canvas.findAllByRole("button", {
      name: "Zeitraum bis 18. Dezember 2026 um 14:05 setzen",
    });
    await userEvent.click(narrow as HTMLElement);
    await waitFor(() =>
      expect(args.onSearchChange).toHaveBeenCalledWith({
        from: expect.any(String),
        to: new Date(2026, 11, 18, 14, 5, 1).toISOString(),
      }),
    );
  },
});

/**
 * A quick range reaches back from now and stays open at the end: the
 * last 15 minutes read from about 15 minutes ago.
 */
export const QuickRange = meta.story({
  args: { search: { range: "15m" } },
  play: async ({ canvas }) => {
    await expect(
      (await canvas.findAllByRole("button", { name: "Letzte 15 Minuten" }))[0],
    ).toBeVisible();
    await expectLogRead((filter) => {
      const reach =
        filter.from === null ? 0 : Date.now() - filter.from.getTime();
      return (
        filter.to === null && reach >= 15 * MINUTE_MS && reach < 16 * MINUTE_MS
      );
    });
  },
});

/** The quick range all reads every stored entry, without a start. */
export const AllRange = meta.story({
  args: { search: { range: "all", correlation: "req-42" } },
  play: async ({ canvas }) => {
    await expect(
      (
        await canvas.findAllByRole("button", {
          name: "Letzte 90 Tage (alle)",
        })
      )[0],
    ).toBeVisible();
    await expectLogRead(
      (filter) =>
        filter.from === null &&
        filter.to === null &&
        filter.correlation === "req-42",
    );
  },
});

/**
 * An older address with days still works: the range starts at local
 * midnight of its first day and includes its last day whole.
 */
export const LegacyDays = meta.story({
  args: { search: { from: "2026-12-01", to: "2026-12-21" } },
  play: async () => {
    await expectLogRead(
      (filter) =>
        filter.from?.getTime() === new Date(2026, 11, 1).getTime() &&
        filter.to?.getTime() === new Date(2026, 11, 22).getTime(),
    );
  },
});

/**
 * Choosing a quick range puts it into the address; the default range
 * leaves the address plain.
 */
export const ChooseQuickRange = meta.story({
  args: { search: { range: "1h" } },
  play: async ({ args, canvas }) => {
    const [time] = await canvas.findAllByRole("button", {
      name: "Letzte Stunde",
    });
    await userEvent.click(time as HTMLElement);
    const [panel] = await screen.findAllByRole("dialog", { name: "Zeitraum" });
    await userEvent.click(
      within(panel as HTMLElement).getByRole("button", {
        name: /^(Letzte 7 Tage|7 Tage)$/,
      }),
    );
    await expect(args.onSearchChange).toHaveBeenCalledWith({});
  },
});

/** The correlation field filters once typing pauses, trimmed. */
export const TypeCorrelation = meta.story({
  play: async ({ args, canvas }) => {
    const [field] = await canvas.findAllByRole("searchbox", {
      name: "Korrelations-ID",
    });
    await userEvent.type(field as HTMLElement, " req-42 ");
    await expect(field).toHaveValue(" req-42 ");
    await expect(args.onSearchChange).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(args.onSearchChange).toHaveBeenCalledWith({
        correlation: "req-42",
      }),
    );
    await expect(args.onSearchChange).toHaveBeenCalledTimes(1);
  },
});
