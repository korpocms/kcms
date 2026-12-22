import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { OrgDangerZone } from "./org-danger-zone.tsx";

const meta = {
  title: "Organisms/DangerZone",
  component: OrgDangerZone,
  args: {
    title: "Gefahrenbereich",
    rows: [
      {
        title: "Administratorrechte entziehen",
        description: "Hat danach nur noch die Rechte der eigenen Gruppen.",
        action: { label: "Entziehen", onPress: fn(), state: "enabled" },
      },
      {
        title: "Konto sperren",
        description: "Kann sich danach nicht mehr anmelden.",
        action: { label: "Sperren", onPress: fn(), state: "enabled" },
      },
    ],
  },
} satisfies Meta<typeof OrgDangerZone>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Enabled: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Gefahrenbereich" }),
    ).toHaveLength(2);
    const [button] = canvas.getAllByRole("button", { name: "Sperren" });
    await userEvent.click(button);
    await expect(args.rows[1]?.action.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Disabled: Story = {
  args: {
    rows: [
      {
        title: "Konto sperren",
        description: "Kann sich danach nicht mehr anmelden.",
        action: { label: "Sperren", onPress: fn(), state: "disabled" },
      },
    ],
  },
  play: async ({ canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Sperren" });
    await expect(button).toBeDisabled();
  },
};

export const DisabledWithReason: Story = {
  args: {
    rows: [
      {
        title: "Administratorrechte entziehen",
        description: "Hat danach nur noch die Rechte der eigenen Gruppen.",
        action: {
          label: "Entziehen",
          onPress: fn(),
          state: "disabled",
          disabledReason:
            "Die eigenen Administratorrechte kann nur ein anderer Administrator ändern.",
        },
      },
    ],
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Entziehen" });
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Die eigenen Administratorrechte kann nur ein anderer Administrator ändern.",
    );
    await userEvent.keyboard("{Enter}");
    await expect(args.rows[0]?.action.onPress).not.toHaveBeenCalled();
  },
};

export const Pending: Story = {
  args: {
    rows: [
      {
        title: "Konto sperren",
        description: "Kann sich danach nicht mehr anmelden.",
        action: { label: "Sperren", onPress: fn(), state: "pending" },
      },
    ],
  },
};
