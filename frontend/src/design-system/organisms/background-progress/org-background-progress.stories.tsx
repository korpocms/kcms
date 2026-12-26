import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor } from "storybook/test";
import { OrgBackgroundProgress } from "./org-background-progress.tsx";

const ENTRIES = [
  {
    id: "1",
    name: "IMG_3010.jpg",
    status: { kind: "done", text: "Hochgeladen" },
  },
  {
    id: "2",
    name: "IMG_3011.jpg",
    status: { kind: "sending", fraction: 0.5 },
  },
] as const;

const meta = {
  title: "Organisms/BackgroundProgress",
  component: OrgBackgroundProgress,
  parameters: { layout: "fullscreen", overlay: true },
  args: {
    state: "running",
    title: "Lädt hoch: 1 von 2",
    detail: "Fotos in „Weihnachtskneipe“",
    fraction: 0.75,
    openLabel: "Details öffnen",
    closeLabel: "Schließen",
    isOpen: false,
    onOpenChange: fn(),
    onClose: fn(),
    panel: {
      title: "Fotos werden hochgeladen",
      description: "Weihnachtskneipe · 1 von 2",
      listLabel: "Uploads",
      entries: ENTRIES,
      note: "Schließt du die Leiste, läuft das Hochladen weiter.",
    },
  },
} satisfies Meta<typeof OrgBackgroundProgress>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Running: the card in the corner, without ×; a press opens the panel. */
export const Running: Story = {
  play: async ({ args, canvas }) => {
    const [card] = canvas.getAllByRole("button", { name: /Details öffnen/ });
    await userEvent.click(card as HTMLElement);
    await expect(args.onOpenChange).toHaveBeenCalledWith(true);
    (card as HTMLElement).blur();
  },
};

/** The panel with each item; only its × closes it. */
export const PanelOpen: Story = {
  args: { isOpen: true },
  play: async ({ args }) => {
    const [name] = await screen.findAllByText("IMG_3011.jpg");
    await expect(name).toBeVisible();
    const [close] = screen.getAllByRole("button", { name: "Schließen" });
    await userEvent.click(close as HTMLElement);
    await expect(args.onOpenChange).toHaveBeenCalledWith(false);
  },
};

/** Done: × closes it, and it closes by itself after the time given. */
export const Done: Story = {
  args: {
    state: "done",
    title: "2 Fotos hochgeladen",
    detail: "in „Weihnachtskneipe“",
    fraction: 1,
    closesAfterSeconds: 0.2,
  },
  play: async ({ args }) => {
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
  },
};

/** Done with a failure: it stays until closed. */
export const Failed: Story = {
  args: {
    state: "failed",
    title: "1 von 2 hochgeladen",
    detail: "1 Foto nicht hochgeladen",
    fraction: 1,
    closesAfterSeconds: 0.2,
  },
  play: async ({ args, canvas }) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await expect(args.onClose).not.toHaveBeenCalled();
    const [close] = canvas.getAllByRole("button", { name: "Schließen" });
    await userEvent.click(close as HTMLElement);
    await expect(args.onClose).toHaveBeenCalled();
  },
};
