import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import type { LinkControl } from "./editor-field";
import { LinkField } from "./link-field";

const more: LinkControl = {
  kind: "link",
  label: "Mehr erfahren",
  target: { kind: "page", pageId: "p-1" },
  targets: ["none", "page", "address"],
  maxLength: 100,
};

const meta = preview.meta({
  title: "Features/Website/LinkField",
  component: LinkField,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    label: "Erste Schaltfläche",
    link: more,
    error: "none",
    pages: [
      { id: "p-1", name: "Unser Haus (/unser-haus)" },
      { id: "p-2", name: "Kontakt (/kontakt)" },
    ],
    onChange: fn(),
  },
});

export const ToAPage = meta.story({
  play: async ({ args, canvas }) => {
    const [none] = canvas.getAllByRole("radio", { name: "Kein Link" });
    await userEvent.click(none as HTMLElement);
    await expect(args.onChange).toHaveBeenCalledWith({
      kind: "link",
      label: "Mehr erfahren",
      target: { kind: "none" },
    });
    (document.activeElement as HTMLElement).blur();
  },
});

export const ToAnInvalidAddress = meta.story({
  args: {
    link: { ...more, target: { kind: "address", url: "verein.example" } },
    error: "address-invalid",
  },
});

export const WithoutATarget = meta.story({
  args: {
    link: { ...more, target: { kind: "page", pageId: null } },
    error: "target-missing",
  },
});

export const None = meta.story({
  args: { link: { ...more, label: "", target: { kind: "none" } } },
});
