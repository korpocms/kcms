import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type {
  ActivityFacade,
  ActivityLogEntry,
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

/** A facade whose log holds the one entry above. */
const facade: ActivityFacade = {
  log: async () => ({ entries: [entry], next: null, namesUnavailable: false }),
  channels: async () => ["mail"],
  // A cut export whose oldest entry is from 18 December.
  export: fn(async () => ({
    blob: new Blob([""], { type: "application/x-ndjson" }),
    fileName: "kcms-log-20261215-20261222.jsonl",
    entries: 0,
    cutOffAt: new Date(2026, 11, 18, 14, 5),
  })),
};

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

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
      <QueryClientProvider client={queryClient}>
        <ActivityFacadeProvider facade={facade}>
          <Story />
        </ActivityFacadeProvider>
      </QueryClientProvider>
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
        from: "",
      }),
    );
  },
});

/**
 * Herunterladen in the export menu exports the filter of the page; the
 * cut file offers to end the range on the day of its oldest entry,
 * which changes the filter.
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
      name: "Zeitraum bis 18. Dezember 2026 setzen",
    });
    await userEvent.click(narrow as HTMLElement);
    await waitFor(() =>
      expect(args.onSearchChange).toHaveBeenCalledWith({ to: "2026-12-18" }),
    );
  },
});
