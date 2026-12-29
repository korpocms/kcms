import { expect, fn, screen, userEvent } from "storybook/test";
import preview from "../../../../../.storybook/preview";
import {
  type PhotoUpload,
  type UploadProgressState,
  UploadProgressView,
} from "./upload-progress-view";

const upload = (index: number, status: PhotoUpload["status"]): PhotoUpload => ({
  id: `u-${index}`,
  name: `IMG_30${10 + index}.jpg`,
  eventId: "e-1",
  eventTitle: "Weihnachtskneipe",
  status,
});

const running: UploadProgressState = {
  kind: "shown",
  phase: "running",
  done: 2,
  failed: 0,
  total: 6,
  fraction: 0.42,
  events: { kind: "one", title: "Weihnachtskneipe", albumHref: "#album" },
  uploads: [
    upload(0, { kind: "done" }),
    upload(1, { kind: "done" }),
    upload(2, { kind: "sending", fraction: 0.5 }),
    upload(3, { kind: "waiting" }),
    upload(4, { kind: "waiting" }),
    upload(5, { kind: "waiting" }),
  ],
  isOpen: false,
};

const meta = preview.meta({
  title: "Features/Photos/UploadProgress",
  component: UploadProgressView,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: { state: running, onOpenChange: fn(), onClose: fn() },
});

/** While photos upload: the card in the corner, without ×. */
export const Running = meta.story({
  play: async ({ args, canvas }) => {
    const [card] = canvas.getAllByRole("button", {
      name: /Lädt hoch: 2 von 6/,
    });
    await userEvent.click(card as HTMLElement);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
  },
});

/** Before the first photo is sent, such as while other requests run. */
export const Waiting = meta.story({
  args: {
    state: {
      ...running,
      phase: "waiting",
      done: 0,
      fraction: 0,
      uploads: running.uploads.map((entry) => ({
        ...entry,
        status: { kind: "waiting" },
      })),
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("6 Fotos warten")).not.toHaveLength(0);
  },
});

/** The panel with each photo; only × closes it. */
export const PanelOpen = meta.story({
  args: { state: { ...running, isOpen: true } },
  play: async () => {
    const [panel] = await screen.findAllByRole("dialog", {
      name: "Fotos werden hochgeladen",
    });
    await expect(panel).toBeVisible();
    await expect(screen.getAllByText("IMG_3012.jpg")).not.toHaveLength(0);
    await expect(screen.getAllByText("Wartet")).not.toHaveLength(0);
  },
});

/** Done: the album's link in the panel, and the card closes after 5 s. */
export const Done = meta.story({
  args: {
    state: {
      ...running,
      phase: "done",
      done: 6,
      fraction: 1,
      uploads: running.uploads.map((entry) => ({
        ...entry,
        status: { kind: "done" },
      })),
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Schließen" }),
    ).not.toHaveLength(0);
  },
});

/** Done with a failure: it stays until closed. */
export const Failed = meta.story({
  args: {
    state: {
      ...running,
      phase: "failed",
      done: 5,
      failed: 1,
      fraction: 1,
      uploads: [
        ...running.uploads
          .slice(0, 5)
          .map((entry) => ({ ...entry, status: { kind: "done" } as const })),
        upload(5, { kind: "failed", problem: "unreadable" }),
      ],
    },
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("1 Foto nicht hochgeladen"),
    ).not.toHaveLength(0);
  },
});

/** Without uploads nothing shows. */
export const Nothing = meta.story({
  args: { state: { kind: "none" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toEqual([]);
  },
});
