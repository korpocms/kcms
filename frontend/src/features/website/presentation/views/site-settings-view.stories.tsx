import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SiteSettingsForm,
  type SiteSettingsState,
  SiteSettingsView,
} from "./site-settings-view";

const choice = {
  kind: "choice",
  pageId: "p-1",
  pages: [
    { id: "p-1", title: "Willkommen" },
    { id: "p-2", title: "Unser Haus" },
  ],
  error: "none",
  none: "gone",
} as const;

const form: SiteSettingsForm = {
  homepage: choice,
  contactEmail: "aktivitas@verein.example",
  contactEmailError: "none",
  notice: "none",
  saveState: "enabled",
};

const showing = (content: SiteSettingsState["content"]): SiteSettingsState => ({
  content,
  leaveDialog: "closed",
  toast: { kind: "none" },
});

const loaded = (changes: Partial<SiteSettingsForm>) =>
  showing({ kind: "loaded", form: { ...form, ...changes } });

const meta = preview.meta({
  title: "Features/Website/Settings",
  component: SiteSettingsView,
  parameters: { layout: "padded", screenshot: { widths: [390, 1280] } },
  args: {
    state: loaded({}),
    onHomepageChange: fn(),
    onContactEmailChange: fn(),
    onSave: fn(),
    onLeave: fn(),
    onStay: fn(),
    onBack: fn(),
  },
});

export const Loaded = meta.story({
  play: async ({ args, canvas }) => {
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
    (document.activeElement as HTMLElement).blur();
  },
});

export const NoPages = meta.story({
  args: {
    state: loaded({
      homepage: { kind: "no-pages" },
      contactEmail: "",
      saveState: "disabled",
    }),
  },
});

export const Rejected = meta.story({
  args: {
    state: loaded({
      homepage: { ...choice, error: "not-published" },
      contactEmail: "niemand",
      contactEmailError: "invalid",
    }),
  },
});

export const Loading = meta.story({
  args: { state: showing({ kind: "loading" }) },
});

export const Failed = meta.story({
  args: { state: showing({ kind: "failed" }) },
});
