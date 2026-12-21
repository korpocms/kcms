import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomButton } from "../button/atom-button.tsx";
import { AtomMenu } from "../menu/atom-menu.tsx";
import { AtomTooltip } from "./atom-tooltip.tsx";

const meta = {
  title: "Atoms/Tooltip",
  component: AtomTooltip,
  args: {
    text: "Weitere Aktionen",
    children: (
      <AtomMenu
        label="Weitere Aktionen"
        groups={[[{ id: "edit", label: "Bearbeiten", onAction: fn() }]]}
      />
    ),
  },
} satisfies Meta<typeof AtomTooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const OnIconButton: Story = {
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Weitere Aktionen",
    });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    const tooltip = await screen.findByRole("tooltip");
    await expect(tooltip).toHaveTextContent("Weitere Aktionen");
    await expect(trigger).toHaveAttribute("aria-describedby", tooltip.id);
  },
};

export const OnButton: Story = {
  args: {
    text: "Speichert die Änderungen als Entwurf",
    children: (
      <AtomButton
        label="Entwurf speichern"
        appearance="secondary"
        onPress={fn()}
      />
    ),
  },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Entwurf speichern",
    });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Speichert die Änderungen als Entwurf",
    );
  },
};
