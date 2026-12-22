import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type SemesterSettingsForm,
  type SemesterSettingsState,
  SemesterSettingsView,
} from "./semester-settings-view";

const filled: SemesterSettingsForm = {
  handoverDays: "28",
  handoverError: "none",
  notice: "none",
  saveState: "enabled",
};

const loaded = (
  form: Partial<SemesterSettingsForm>,
): SemesterSettingsState => ({
  content: { kind: "loaded", form: { ...filled, ...form } },
  toast: { kind: "none" },
});

const meta = preview.meta({
  title: "Features/Semesters/SemesterSettings",
  component: SemesterSettingsView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: loaded({}),
    onHandoverDaysChange: fn(),
    onSave: fn(),
  },
});

export const Filled = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByText(
        /die bisherigen und die neuen Funktionsträger beide die Rechte ihrer Funktion/,
      )[0],
    ).toBeVisible();
    const [field] = canvas.getAllByRole("textbox", {
      name: "Übergabezeit in Tagen",
    });
    await userEvent.type(field as HTMLElement, "0");
    await expect(args.onHandoverDaysChange).toHaveBeenCalledWith("280");
    const [save] = canvas.getAllByRole("button", { name: "Speichern" });
    await userEvent.click(save as HTMLElement);
    await expect(args.onSave).toHaveBeenCalledTimes(1);
  },
});

export const NoHandover = meta.story({
  args: { state: loaded({ handoverDays: "0" }) },
});

export const Invalid = meta.story({
  args: {
    state: loaded({
      handoverDays: "120",
      handoverError: "invalid",
      notice: "rejected",
    }),
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Gib eine ganze Zahl von 0 bis 90 an.")[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByText("Bitte prüfe die markierten Angaben.")[0],
    ).toBeVisible();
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
