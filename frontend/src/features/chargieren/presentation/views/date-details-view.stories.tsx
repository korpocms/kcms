import { expect } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { DateDetails } from "./date-details-view";

const meta = preview.meta({
  title: "Features/Chargieren/DateDetails",
  component: DateDetails,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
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
  },
});
