import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type NavigationForm,
  type NavigationState,
  NavigationView,
} from "./navigation-view";

const form: NavigationForm = {
  entries: [
    {
      id: "1",
      label: "Start",
      labelError: "none",
      target: { kind: "published", title: "Willkommen", address: "/" },
    },
    {
      id: "2",
      label: "Garten",
      labelError: "none",
      target: { kind: "draft", title: "Unser Garten", address: "/garten" },
    },
    {
      id: "3",
      label: "Verband",
      labelError: "none",
      target: {
        kind: "external",
        url: "https://verband.example",
        urlError: "none",
      },
    },
  ],
  pages: [
    { id: "p-1", title: "Willkommen" },
    { id: "p-2", title: "Unser Garten" },
  ],
  add: "enabled",
  notice: "none",
  saveState: "disabled",
};

const showing = (
  content: NavigationState["content"],
  leaveDialog: NavigationState["leaveDialog"] = "closed",
): NavigationState => ({ content, leaveDialog, toast: { kind: "none" } });

const loaded = (changes: Partial<NavigationForm>) =>
  showing({ kind: "loaded", form: { ...form, ...changes } });

const meta = preview.meta({
  title: "Features/Website/Navigation",
  component: NavigationView,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    state: loaded({}),
    onLabelChange: fn(),
    onUrlChange: fn(),
    onAddPage: fn(),
    onAddExternal: fn(),
    onMove: fn(),
    onRemove: fn(),
    onSave: fn(),
    onLeave: fn(),
    onStay: fn(),
    onBack: fn(),
  },
});

export const Saved = meta.story({
  play: async ({ args, canvas, canvasElement }) => {
    const press = async (name: string) => {
      const [button] = canvas.getAllByRole("button", { name });
      await userEvent.click(button as HTMLElement);
    };
    await press("1. Start nach unten");
    await expect(args.onMove).toHaveBeenCalledWith("1", 1);
    await press("3. Verband entfernen");
    await expect(args.onRemove).toHaveBeenCalledWith("3");
    await press("Eintrag hinzufügen");
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole("menuitem", {
        name: "Unser Garten",
      }),
    );
    await expect(args.onAddPage).toHaveBeenCalledWith("p-2");
    (document.activeElement as HTMLElement).blur();
  },
});

export const Rejected = meta.story({
  args: {
    state: loaded({
      entries: [
        {
          id: "1",
          label: "",
          labelError: "invalid",
          target: { kind: "missing" },
        },
        {
          id: "2",
          label: "Verband",
          labelError: "none",
          target: { kind: "external", url: "http://x", urlError: "invalid" },
        },
      ],
      notice: "rejected",
      saveState: "enabled",
    }),
  },
  play: async ({ args, canvas }) => {
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
});

export const Empty = meta.story({
  args: { state: loaded({ entries: [], pages: [] }) },
});

export const Leaving = meta.story({
  parameters: { overlay: true },
  args: { state: showing({ kind: "loaded", form }, "open") },
});

export const Loading = meta.story({
  args: { state: showing({ kind: "loading" }) },
});

export const Failed = meta.story({
  args: { state: showing({ kind: "failed" }) },
});
