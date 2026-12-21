import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgEmptyState } from "./org-empty-state.tsx";

const meta = {
  title: "Organisms/EmptyState",
  component: OrgEmptyState,
  args: {
    glyph: glyphs.info,
    title: "Noch keine Termine",
    message:
      "Sobald ein Termin für dieses Semester angelegt ist, erscheint er hier.",
  },
} satisfies Meta<typeof OrgEmptyState>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithoutAction: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { name: "Noch keine Termine" }),
    ).toHaveLength(2);
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

export const WithAction: Story = {
  args: {
    glyph: glyphs.plus,
    action: { label: "Termin anlegen", onPress: fn() },
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Termin anlegen" });
    await userEvent.click(button);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const WithLink: Story = {
  args: { link: { label: "Zur Anmeldung", href: "/app/login" } },
  play: async ({ canvas }) => {
    for (const link of canvas.getAllByRole("link", { name: "Zur Anmeldung" })) {
      await expect(link).toHaveAttribute("href", "/app/login");
    }
  },
};
