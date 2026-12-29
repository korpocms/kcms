import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { AddressSection, type AddressState } from "./address-section";

const closed: AddressState = {
  address: "/unser-haus",
  change: "enabled",
  dialog: { kind: "closed" },
};

const open = (
  dialog: Partial<Extract<AddressState["dialog"], { kind: "open" }>>,
): AddressState => ({
  ...closed,
  dialog: {
    kind: "open",
    slug: "haus",
    slugError: "none",
    oldAddress: "public",
    notice: "none",
    saveState: "enabled",
    ...dialog,
  },
});

const meta = preview.meta({
  title: "Features/Website/AddressSection",
  component: AddressSection,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    state: closed,
    onAddressOpen: fn(),
    onAddressClose: fn(),
    onAddressChange: fn(),
    onAddressSave: fn(),
  },
});

export const Changeable = meta.story({
  play: async ({ args, canvas }) => {
    const [change] = canvas.getAllByRole("button", { name: "Ändern" });
    await userEvent.click(change as HTMLElement);
    await expect(args.onAddressOpen).toHaveBeenCalledTimes(1);
    (document.activeElement as HTMLElement).blur();
  },
});

/** For someone who may not change what visitors see. */
export const Fixed = meta.story({
  args: { state: { ...closed, change: "hidden" } },
});

export const Published = meta.story({
  parameters: { overlay: true },
  args: { state: open({}) },
});

export const DraftRefused = meta.story({
  parameters: { overlay: true },
  args: {
    state: open({
      oldAddress: "unknown",
      slugError: "taken",
      notice: "failed",
    }),
  },
});
