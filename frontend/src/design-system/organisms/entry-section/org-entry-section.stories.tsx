import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OrgEntrySection } from "./org-entry-section.tsx";

const meta = {
  title: "Organisms/EntrySection",
  component: OrgEntrySection,
  args: {
    title: "Ansprechpartner",
    emptyText: "Keine Ansprechpartner angegeben.",
    entries: [
      {
        id: "1",
        title: "Anna Muster",
        details: [
          { label: "Telefon", value: "0151 2345678", href: "tel:01512345678" },
          {
            label: "E-Mail",
            value: "anna@example.org",
            href: "mailto:anna@example.org",
          },
          { label: "Bemerkung", value: "Mutter, abends erreichbar" },
        ],
      },
      { id: "2", title: "Bernd Beispiel", details: [] },
    ],
  },
} satisfies Meta<typeof OrgEntrySection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    const [phone] = canvas.getAllByRole("link", { name: "0151 2345678" });
    await expect(phone).toHaveAttribute("href", "tel:01512345678");
    await expect(canvas.getAllByText("Bernd Beispiel")[0]).toBeVisible();
  },
};

export const Editable: Story = {
  args: { action: { label: "Bearbeiten", onPress: fn() } },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(button as HTMLElement);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Empty: Story = {
  args: { entries: [] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Keine Ansprechpartner angegeben.")[0],
    ).toBeVisible();
  },
};
