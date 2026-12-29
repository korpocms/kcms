import { fn } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { SiteOverlays } from "./site-parts";

const meta = preview.meta({
  title: "Features/Website/SiteOverlays",
  component: SiteOverlays,
  parameters: { overlay: true, screenshot: { widths: [390, 1280] } },
  args: {
    leaveDialog: "closed",
    toast: { kind: "none" },
    onLeave: fn(),
    onStay: fn(),
  },
});

export const Leaving = meta.story({ args: { leaveDialog: "open" } });

export const Saved = meta.story({
  args: { toast: { kind: "saved", key: "1" } },
});
