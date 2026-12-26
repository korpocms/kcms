import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgImageViewer } from "./org-image-viewer.tsx";

/** A landscape picture drawn for the stories: sky, hills, and a sun. */
const PICTURE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 200'%3E%3Crect width='300' height='200' fill='%2387a9c9'/%3E%3Ccircle cx='230' cy='60' r='28' fill='%23f2d27a'/%3E%3Cpath d='M0 150 Q75 100 150 150 T300 140 V200 H0Z' fill='%235d8a5b'/%3E%3C/svg%3E";

const previous = fn();
const next = fn();

const meta = {
  title: "Organisms/ImageViewer",
  component: OrgImageViewer,
  parameters: {
    layout: "fullscreen",
    overlay: true,
    screenshot: { widths: [390, 1280] },
  },
  args: {
    isOpen: true,
    title: "Foto 3 von 24",
    details: {
      title: "Infos zum Foto",
      rows: [
        {
          label: "Veranstaltung",
          value: "Weihnachtskneipe, 12. Dezember 2026",
        },
        { label: "Aufgenommen", value: "12.12.26, 21:04" },
        { label: "Hochgeladen", value: "13.12.26, 09:15" },
        { label: "Hochgeladen von", value: "Max Muster" },
      ],
    },
    src: PICTURE,
    alt: "IMG_2043.jpg",
    badges: [
      { label: "intern", glyph: glyphs.lock, tone: "neutral" },
      { label: "von mir", glyph: glyphs.user, tone: "neutral" },
    ],
    previous: { label: "Vorheriges Foto", onPress: previous },
    next: { label: "Nächstes Foto", onPress: next },
    hasPrevious: true,
    hasNext: true,
    download: { label: "Herunterladen", href: "#download" },
    closeLabel: "Schließen",
    onClose: fn(),
  },
} satisfies Meta<typeof OrgImageViewer>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const dialog of body.getAllByRole("dialog", {
      name: "Foto 3 von 24",
    })) {
      // The overlay fades in, so wait for the enter animation.
      await waitFor(() => expect(dialog).toBeVisible());
    }
    await userEvent.keyboard("{ArrowRight}");
    await expect(next).toHaveBeenCalled();
    await userEvent.keyboard("{ArrowLeft}");
    await expect(previous).toHaveBeenCalled();
  },
};

/** The first picture: there is none before it. */
export const First: Story = {
  args: { title: "Foto 1 von 24", hasPrevious: false },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    for (const button of body.getAllByRole("button", {
      name: "Vorheriges Foto",
    })) {
      await waitFor(() => expect(button).toBeDisabled());
    }
  },
};

/**
 * The details beside the picture, or below it on a phone, after the
 * inspector button; hidden at first.
 */
export const DetailsShown: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.queryAllByText("Hochgeladen von")).toEqual([]);
    for (const button of body.getAllByRole("button", {
      name: "Infos zum Foto",
    })) {
      await waitFor(() => expect(button).toBeVisible());
      // The light and the dark copy are stacked, and only the top one
      // takes a click or the focus; a key pressed on the button reaches
      // both.
      fireEvent.keyDown(button, { key: "Enter" });
      fireEvent.keyUp(button, { key: "Enter" });
      await waitFor(() =>
        expect(button).toHaveAttribute("aria-pressed", "true"),
      );
    }
    await expect(
      body.getAllByRole("heading", { name: "Infos zum Foto", level: 2 }),
    ).not.toHaveLength(0);
    await expect(body.getAllByText("Max Muster")).not.toHaveLength(0);
  },
};
