import { expect, fn, screen, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { EventPanelView } from "./event-panel-view";

const meta = preview.meta({
  title: "Features/Events/EventPanel",
  component: EventPanelView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    href: "/app/events/2026-12-08-stammtisch",
    page: {
      kind: "loaded",
      event: {
        title: "Stammtisch",
        start: {
          year: 2026,
          month: 12,
          day: 8,
          weekday: 2,
          hour: 20,
          minute: 0,
        },
        end: { year: 2026, month: 12, day: 8, weekday: 2, hour: 23, minute: 0 },
        isAllDay: false,
        locationName: "Zum Löwen",
        place: { kind: "address", address: "Marktplatz 3, 69117 Heidelberg" },
        dressCode: "Zivil",
        description: "Nach der Vorlesung.",
        visibility: "internal",
        isCancelled: false,
        obligation: "inoffiziell (io)",
      },
    },
    onClose: fn(),
    onOpenPage: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args }) => {
    // Each theme opens the panel; the dark copy lies on top.
    const panel = within(
      (await screen.findAllByRole("dialog")).at(-1) ?? document.body,
    );
    await expect(
      panel.getByRole("heading", { name: "Stammtisch" }),
    ).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Seite öffnen" }));
    await expect(args.onOpenPage).toHaveBeenCalled();
  },
});

export const Loading = meta.story({ args: { page: { kind: "loading" } } });

export const Failed = meta.story({ args: { page: { kind: "failed" } } });
