import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { type EventPageItem, EventPageView } from "./event-page-view";

const stammtisch: EventPageItem = {
  title: "Stammtisch",
  startsAt: "2026-12-08T19:00:00Z",
  endsAt: "2026-12-08T22:00:00Z",
  timeZone: "Europe/Berlin",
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
  args: { state: { kind: "loaded", event: stammtisch } },
});

export const Internal = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Stammtisch" })[0],
    ).toBeVisible();
    for (const value of [
      "Di, 08.12.2026, 20 Uhr s.t. bis 23 Uhr",
      "inoffiziell (io)",
    ]) {
      await expect(canvas.getAllByText(value)[0]).toBeVisible();
    }
    await expect(
      canvas.getAllByRole("link", { name: "Zurück zu den Veranstaltungen" })[0],
    ).toHaveAttribute("href", "/app/events");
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
