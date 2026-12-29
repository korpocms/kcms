import preview from "../../../../../.storybook/preview";
import { FieldNotices } from "./field-notices";

const meta = preview.meta({
  title: "Features/Website/FieldNotices",
  component: FieldNotices,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
});

export const One = meta.story({ args: { texts: ["Wähle ein Bild."] } });
