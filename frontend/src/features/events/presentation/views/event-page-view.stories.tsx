import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type EventPageItem, EventPageView } from "./event-page-view";

const stammtisch: EventPageItem = {
  title: "Stammtisch",
  start: { year: 2026, month: 12, day: 8, weekday: 2, hour: 20, minute: 0 },
  end: { year: 2026, month: 12, day: 8, weekday: 2, hour: 23, minute: 0 },
  isAllDay: false,
  locationName: "Zum Löwen",
  place: { kind: "address", address: "Marktplatz 3, 69117 Heidelberg" },
  dressCode: "Zivil",
  description: "Nach der Vorlesung.",
  visibility: "internal",
  isCancelled: false,
  obligation: "inoffiziell (io)",
};

const meta = preview.meta({
  title: "Features/Events/EventPage",
  component: EventPageView,
  parameters: {
    layout: "fullscreen",
    screenshot: { widths: [390, 1280] },
  },
  args: { state: { kind: "loaded", event: stammtisch }, onBack: fn() },
});

export const Internal = meta.story({
  play: async ({ canvas, args }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Stammtisch" })[0],
    ).toBeVisible();
    for (const value of [
      "Di, 08.12.2026, 20 Uhr s.t. bis 23 Uhr",
      "inoffiziell (io)",
    ]) {
      await expect(canvas.getAllByText(value)[0]).toBeVisible();
    }
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Veranstaltungen" })[0],
    );
    await expect(args.onBack).toHaveBeenCalled();
  },
});

export const CancelledForGuests = meta.story({
  args: {
    state: {
      kind: "loaded",
      event: {
        ...stammtisch,
        isCancelled: true,
        visibility: "public",
        obligation: "",
      },
    },
  },
  play: async ({ canvas }) => {
    const [title] = canvas.getAllByRole("heading", { name: "Stammtisch" });
    await expect(title).toHaveStyle({ textDecorationLine: "line-through" });
    await expect(canvas.queryAllByText("inoffiziell (io)")).toHaveLength(0);
  },
});

export const Loading = meta.story({ args: { state: { kind: "loading" } } });

export const Failed = meta.story({ args: { state: { kind: "failed" } } });

/** Without a description the facts take the whole width. */
export const WithoutDescription = meta.story({
  args: {
    state: { kind: "loaded", event: { ...stammtisch, description: "" } },
  },
});
