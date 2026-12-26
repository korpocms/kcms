import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomProgressCard } from "./atom-progress-card.tsx";

const meta = {
  title: "Atoms/ProgressCard",
  component: AtomProgressCard,
  args: {
    state: "running",
    title: "Lädt hoch: 2 von 6",
    detail: "Fotos in „Weihnachtskneipe“",
    fraction: 0.42,
    openLabel: "Details öffnen",
    onOpen: fn(),
  },
} satisfies Meta<typeof AtomProgressCard>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Still running: no ×, a press opens the details. */
export const Running: Story = {
  play: async ({ args, canvas }) => {
    const [card] = canvas.getAllByRole("button", { name: /Details öffnen/ });
    await userEvent.click(card as HTMLElement);
    await expect(args.onOpen).toHaveBeenCalled();
    (card as HTMLElement).blur();
    await expect(
      canvas.queryAllByRole("button", { name: "Schließen" }),
    ).toEqual([]);
  },
};

/** Done: the bar is full and × closes the card. */
export const Done: Story = {
  args: {
    state: "done",
    title: "6 Fotos hochgeladen",
    detail: "in „Weihnachtskneipe“",
    fraction: 1,
    close: { label: "Schließen", onClose: fn() },
  },
  play: async ({ args, canvas }) => {
    const [close] = canvas.getAllByRole("button", { name: "Schließen" });
    await userEvent.click(close as HTMLElement);
    await expect(args.close?.onClose).toHaveBeenCalled();
  },
};

/** Done with a failure: its own sign and colour, and × to close. */
export const Failed: Story = {
  args: {
    state: "failed",
    title: "5 von 6 hochgeladen",
    detail: "1 Foto nicht hochgeladen",
    fraction: 1,
    close: { label: "Schließen", onClose: fn() },
  },
};
