import { expect, fn, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type FaviconForm,
  type FaviconState,
  FaviconView,
} from "./favicon-view";

/** A coat of arms drawn for the stories, on a transparent ground. */
const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M40 24H216V136Q216 204 128 240Q40 204 40 136Z' fill='%23264f8f'/%3E%3Cpath d='M40 24H216V88H40Z' fill='%23d9a520'/%3E%3C/svg%3E";

const current: FaviconForm = {
  favicon: { kind: "set", url: FAVICON },
  notice: "none",
  change: "none",
};

const loaded = (form: Partial<FaviconForm>): FaviconState => ({
  content: { kind: "loaded", form: { ...current, ...form } },
  toast: { kind: "none" },
});

const meta = preview.meta({
  title: "Features/Association/Favicon",
  component: FaviconView,
  parameters: {
    layout: "padded",
    screenshot: { widths: [390, 1280] },
  },
  args: { state: loaded({}), onSelect: fn(), onRemove: fn() },
});

export const Current = meta.story({
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("img", {
        name: "Aktuelles Symbol im Browser-Tab",
      })[0],
    ).toBeVisible();
    const [field] = canvas.getAllByLabelText("Anderes Bild auswählen");
    const file = new File(["png"], "wappen.png", { type: "image/png" });
    await userEvent.upload(field as HTMLElement, file);
    await expect(args.onSelect).toHaveBeenCalledWith(file);
    const [remove] = canvas.getAllByRole("button", {
      name: "Symbol entfernen",
    });
    await userEvent.click(remove as HTMLElement);
    await expect(args.onRemove).toHaveBeenCalledOnce();
  },
});

export const None = meta.story({
  args: { state: loaded({ favicon: { kind: "none" } }) },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Noch kein Symbol.")[0]).toBeVisible();
    await expect(canvas.getAllByLabelText("Bild auswählen")[0]).toBeEnabled();
    await expect(
      canvas.queryByRole("button", { name: "Symbol entfernen" }),
    ).toBeNull();
  },
});

export const Uploading = meta.story({
  args: { state: loaded({ change: "uploading" }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByLabelText("Wird hochgeladen …")[0],
    ).toBeDisabled();
    await expect(
      canvas.getAllByRole("button", { name: "Symbol entfernen" })[0],
    ).toBeDisabled();
  },
});

export const Removing = meta.story({
  args: { state: loaded({ change: "removing" }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: /Wird entfernt …/ })[0],
    ).toBeVisible();
    await expect(
      canvas.getAllByLabelText("Anderes Bild auswählen")[0],
    ).toBeDisabled();
  },
});

export const Unreadable = meta.story({
  args: { state: loaded({ notice: "unreadable" }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/Das Bild konnte nicht gelesen werden/)[0],
    ).toBeVisible();
  },
});

export const UploadFailed = meta.story({
  args: { state: loaded({ notice: "upload-failed" }) },
});

export const RemoveFailed = meta.story({
  args: { state: loaded({ notice: "remove-failed" }) },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText(/Das Entfernen hat nicht geklappt/)[0],
    ).toBeVisible();
  },
});

export const Saved = meta.story({
  args: { state: { ...loaded({}), toast: { kind: "saved", key: 1 } } },
});

export const Removed = meta.story({
  args: {
    state: {
      ...loaded({ favicon: { kind: "none" } }),
      toast: { kind: "removed", key: 1 },
    },
  },
});
