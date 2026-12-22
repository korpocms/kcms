import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { MolTextField } from "../text-field/mol-text-field.tsx";
import { MolFieldGroup } from "./mol-field-group.tsx";

const meta = {
  title: "Molecules/FieldGroup",
  component: MolFieldGroup,
  args: {
    title: "Ansprechpartner 1",
    fields: (
      <>
        <MolTextField label="Name" value="Anna Muster" onChange={fn()} />
        <MolTextField label="Telefon" value="0151 2345678" onChange={fn()} />
      </>
    ),
  },
} satisfies Meta<typeof MolFieldGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("group", { name: "Ansprechpartner 1" })[0],
    ).toBeVisible();
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

export const Removable: Story = {
  args: { removeAction: { label: "Entfernen", onPress: fn() } },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Entfernen" });
    await userEvent.click(button as HTMLElement);
    await expect(args.removeAction?.onPress).toHaveBeenCalledTimes(1);
  },
};
