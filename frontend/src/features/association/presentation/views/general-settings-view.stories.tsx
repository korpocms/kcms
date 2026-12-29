import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type GeneralForm,
  GeneralSettingsView,
  type GeneralSettingsState,
} from "./general-settings-view";

const filled: GeneralForm = {
  name: "Corps Beispiel",
  nameState: "set",
  nameError: "none",
  theme: "violet",
  themes: [
    "violet",
    "darkred",
    "pink",
    "lightgreen",
    "green",
    "blue",
    "lightblue",
    "graphite",
  ],
  mainAddress: "https://corps-beispiel.example",
  mainAddressState: "set",
  mainAddressError: "none",
  furtherAddresses: {
    kind: "listed",
    rows: [
      { key: "0", value: "https://www.corps-beispiel.example", error: "none" },
    ],
  },
  addressesError: { kind: "none" },
  addAddress: "enabled",
  notice: "none",
  saveState: "enabled",
};

const loaded = (form: Partial<GeneralForm>): GeneralSettingsState => ({
  content: { kind: "loaded", form: { ...filled, ...form } },
  toast: { kind: "none" },
});

const meta = preview.meta({
  title: "Features/Association/GeneralSettings",
  component: GeneralSettingsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded({}),
    onNameChange: fn(),
    onThemeChange: fn(),
    onMainAddressChange: fn(),
    onAddressChange: fn(),
    onAddAddress: fn(),
    onRemoveAddress: fn(),
    onSave: fn(),
  },
});

export const Filled = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText(
        "Steht als Absender in jeder E-Mail, die KCMS verschickt.",
      )[0],
    ).toBeVisible();
    const [remove] = canvas.getAllByRole("button", {
      name: "Weitere Adresse 1 entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemoveAddress).toHaveBeenCalledWith(0);
    for (const violet of canvas.getAllByRole("radio", { name: "Violett" })) {
      await expect(violet).toBeChecked();
    }
    const [green] = canvas.getAllByRole("radio", { name: "Grün" });
    await userEvent.click(green as HTMLElement);
    await expect(args.onThemeChange).toHaveBeenCalledWith("green");
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
});

export const Empty = meta.story({
  args: {
    state: loaded({
      name: "",
      nameState: "empty",
      mainAddress: "",
      mainAddressState: "missing",
      furtherAddresses: { kind: "none" },
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/Ohne Namen tragen E-Mails keinen Absendernamen/)[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText(/Ohne Hauptadresse verschickt KCMS keine Links/)[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Keine weiteren Adressen.")[0],
    ).toBeVisible();
  },
});

export const RefusedValues = meta.story({
  args: {
    state: loaded({
      name: "Corps Beispiel\u00a0".repeat(8),
      nameError: "invalid",
      mainAddress: "http://corps-beispiel.example",
      mainAddressError: "needs-https",
      furtherAddresses: {
        kind: "listed",
        rows: [
          {
            key: "0",
            value: "https://corps-beispiel.example/app",
            error: "invalid",
          },
          {
            key: "1",
            value: "http://corps-beispiel.example",
            error: "duplicate",
          },
        ],
      },
      notice: "rejected",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        "Die Hauptadresse braucht https, außer auf dem eigenen Rechner (localhost).",
      )[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Diese Adresse steht schon weiter oben.")[0],
    ).toBeVisible();
  },
});

export const LocksOut = meta.story({
  args: {
    state: loaded({
      mainAddress: "https://neu.corps-beispiel.example",
      furtherAddresses: { kind: "none" },
      addressesError: {
        kind: "locks-out",
        current: "https://corps-beispiel.example",
      },
      notice: "rejected",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(
        /Die Adresse, unter der du KCMS gerade geöffnet hast \(https:\/\/corps-beispiel\.example\)/,
      )[0],
    ).toBeVisible();
  },
});

export const MainAddressRequired = meta.story({
  args: {
    state: loaded({
      mainAddress: "",
      mainAddressState: "missing",
      mainAddressError: "required",
      notice: "rejected",
    }),
  },
});

export const FullList = meta.story({
  args: {
    state: loaded({
      furtherAddresses: {
        kind: "listed",
        rows: Array.from({ length: 9 }, (_, index) => ({
          key: String(index),
          value: `https://alt${index + 1}.corps-beispiel.example`,
          error: index === 3 ? ("refused" as const) : ("none" as const),
        })),
      },
      addAddress: "disabled",
    }),
  },
});

export const Saving = meta.story({
  args: { state: loaded({ saveState: "pending" }) },
});

export const SaveFailed = meta.story({
  args: { state: loaded({ notice: "save-failed" }) },
});

export const Saved = meta.story({
  args: {
    state: { ...loaded({}), toast: { kind: "saved", key: 1 } },
  },
});

export const Loading = meta.story({
  args: { state: { content: { kind: "loading" }, toast: { kind: "none" } } },
});

export const LoadFailed = meta.story({
  args: { state: { content: { kind: "failed" }, toast: { kind: "none" } } },
});
