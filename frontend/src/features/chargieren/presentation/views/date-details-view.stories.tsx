import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { DateDetails } from "./date-details-view";

const meta = preview.meta({
  title: "Features/Chargieren/DateDetails",
  component: DateDetails,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    hostMark: { kind: "plain" },
    state: {
      kind: "loaded",
      date: {
        name: "125. Stiftungsfest",
        start: {
          year: 2027,
          month: 5,
          day: 15,
          weekday: 6,
          hour: 19,
          minute: 15,
        },
        isAllDay: false,
        hostName: "KStV Rheno-Palatia Köln",
        location: "Festsaal am Rheinufer",
        dressCode: "Vollwichs",
        isCancelled: false,
      },
    },
  },
});

/** Without a title, which the page or the panel around it shows. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Sa, 15.05.2027, 19 Uhr c.t.")[0],
    ).toBeVisible();
    await expect(canvas.queryAllByText("125. Stiftungsfest")).toHaveLength(0);
    // Without the permission to see the register, the host is only named.
    await expect(
      canvas.getAllByText("KStV Rheno-Palatia Köln")[0],
    ).toBeVisible();
    await expect(canvas.queryAllByRole("link")).toHaveLength(0);
  },
});

/** Who may see the register sees the band and gets to the host's page. */
export const HostWithBand = meta.story({
  args: {
    hostMark: {
      kind: "band",
      href: "#rheno-palatia",
      parts: [
        { units: 1, colour: "#d4a017" },
        { units: 9, colour: "#1f4e9c" },
        { units: 9, colour: "#ffffff" },
        { units: 9, colour: "#d4a017" },
      ],
      text: "Blau-Weiß-Gold mit goldener Perkussion",
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("img", {
        name: "Blau-Weiß-Gold mit goldener Perkussion",
      })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByRole("link", { name: "KStV Rheno-Palatia Köln" })[0],
    ).toHaveAttribute("href", "#rheno-palatia");
  },
});

export const HostWithoutColours = meta.story({
  args: { hostMark: { kind: "colourless", href: "#rheno-palatia" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("link", { name: "KStV Rheno-Palatia Köln" })[0],
    ).toBeVisible();
    await expect(canvas.queryAllByRole("img")).toHaveLength(0);
  },
});

/** While the band loads and if it fails; the name keeps its place. */
export const HostUnknown = meta.story({
  args: { hostMark: { kind: "unknown" } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("KStV Rheno-Palatia Köln")[0],
    ).toBeVisible();
    await expect(canvas.queryAllByRole("link")).toHaveLength(0);
  },
});
