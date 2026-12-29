import { expect, fn, userEvent, within } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import { storyImage } from "./image.stories-data";
import { ImagePicker, type ImagePickerState } from "./image-picker";

type Open = Extract<ImagePickerState, { kind: "open" }>;

const open = (changes: Partial<Open> = {}): Open => ({
  kind: "open",
  images: {
    kind: "loaded",
    images: ["Haus.jpg", "Garten.jpg", "Wappen.png", "Fest.jpg"].map(
      (name, index) => ({ id: `i-${index}`, name, src: storyImage(index) }),
    ),
  },
  selection: { kind: "none" },
  notice: "none",
  uploadState: "enabled",
  question: "none",
  deleteState: "enabled",
  ...changes,
});

const meta = preview.meta({
  title: "Features/Website/ImagePicker",
  component: ImagePicker,
  parameters: {
    layout: "padded",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    state: open(),
    onSelect: fn(),
    onUpload: fn(),
    onChoose: fn(),
    onClose: fn(),
    onAskDelete: fn(),
    onDeleteClose: fn(),
    onDeleteConfirm: fn(),
  },
});

/** Presses the button in the dark copy of the dialog, which lies on top. */
async function press(canvasElement: HTMLElement, name: string) {
  const body = within(canvasElement.ownerDocument.body);
  const buttons = await body.findAllByRole("button", { name });
  await userEvent.click(buttons.at(-1) ?? document.body);
}

export const NothingSelected = meta.story({
  play: async ({ args, canvasElement }) => {
    await press(canvasElement, "Garten.jpg");
    await expect(args.onSelect).toHaveBeenCalledWith(["i-1"]);
    await press(canvasElement, "Übernehmen");
    await expect(args.onChoose).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement).blur();
  },
});

export const UnusedSelected = meta.story({
  args: {
    state: open({
      selection: { kind: "unused", id: "i-1", name: "Garten.jpg", usedBy: [] },
    }),
  },
  play: async ({ args, canvasElement }) => {
    await press(canvasElement, "Bild löschen");
    await expect(args.onAskDelete).toHaveBeenCalledTimes(1);
    await press(canvasElement, "Übernehmen");
    await expect(args.onChoose).toHaveBeenCalledTimes(1);
    (document.activeElement as HTMLElement).blur();
  },
});

export const UsedSelected = meta.story({
  args: {
    state: open({
      selection: {
        kind: "used",
        id: "i-0",
        name: "Haus.jpg",
        usedBy: ["Willkommen", "Unser Haus"],
      },
    }),
  },
});

export const Uploading = meta.story({
  args: { state: open({ uploadState: "pending" }) },
});

export const Unreadable = meta.story({
  args: { state: open({ notice: "unreadable" }) },
});

export const Empty = meta.story({
  args: { state: open({ images: { kind: "loaded", images: [] } }) },
});

export const Loading = meta.story({
  args: { state: open({ images: { kind: "loading" } }) },
});

export const Failed = meta.story({
  args: { state: open({ images: { kind: "failed" } }) },
});

export const Deleting = meta.story({
  args: {
    state: open({
      selection: { kind: "unused", id: "i-1", name: "Garten.jpg", usedBy: [] },
      question: "delete",
    }),
  },
});
