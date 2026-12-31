import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { VisitsView } from "./visits-view";

const meta = preview.meta({
  title: "Features/Chargieren/Visits",
  component: VisitsView,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    state: {
      kind: "loaded",
      visits: [
        {
          id: "d-1",
          href: "#125",
          day: { year: 2027, month: 5, day: 15 },
          name: "125. Stiftungsfest",
          participantCount: 0,
          isCancelled: false,
          isPast: false,
        },
        {
          id: "d-2",
          href: "#kneipe",
          day: { year: 2026, month: 1, day: 17 },
          name: "Winterkneipe",
          participantCount: 1,
          isCancelled: true,
          isPast: true,
        },
        {
          id: "d-3",
          href: "#123",
          day: { year: 2025, month: 5, day: 7 },
          name: "123. Stiftungsfest",
          participantCount: 4,
          isCancelled: false,
          isPast: true,
        },
      ],
    },
  },
});

/** A coming, a cancelled, and a past one, each leading to its page. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    const [list] = canvas.getAllByRole("list", { name: "Unsere Besuche" });
    await expect(
      Array.from(list.children).map((entry) => entry.textContent),
    ).toEqual([
      "15.05.2027125. StiftungsfestKeine Chargierten",
      "17.01.2026Winterkneipeabgesagt1 Chargierter",
      "07.05.2025123. Stiftungsfest4 Chargierte",
    ]);
    await expect(
      canvas.getAllByRole("link", { name: "125. Stiftungsfest" })[0],
    ).toHaveAttribute("href", "#125");
    await expect(
      canvas.getAllByRole("link", { name: "Winterkneipe" })[0],
    ).toHaveStyle({ textDecorationLine: "line-through" });
  },
});

export const Empty = meta.story({
  args: { state: { kind: "loaded", visits: [] } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Bisher kein Chargiertermin bei dieser Korporation.",
      )[0],
    ).toBeVisible();
  },
});

export const Loading = meta.story({
  args: { state: { kind: "loading" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("list", { name: "Unsere Besuche" })[0],
    ).toHaveAttribute("aria-busy", "true");
  },
});

export const Failed = meta.story({
  args: { state: { kind: "failed" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Unsere Besuche" })[0],
    ).toBeVisible();
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent(
      "Die Daten konnten nicht geladen werden.",
    );
  },
});
