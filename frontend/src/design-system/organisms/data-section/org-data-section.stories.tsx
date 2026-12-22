import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { OrgDataSection } from "./org-data-section.tsx";

const meta = {
  title: "Organisms/DataSection",
  component: OrgDataSection,
  args: {
    title: "Kartellverband",
    rows: [{ label: "KV-Nummer", value: "A123" }],
    links: [
      {
        label: "Profil im KV-Intern",
        href: "https://kv-intern.example/bundesbrueder/A123",
      },
    ],
  },
} satisfies Meta<typeof OrgDataSection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    const [link] = canvas.getAllByRole("link", { name: "Profil im KV-Intern" });
    await expect(link).toHaveAttribute(
      "href",
      "https://kv-intern.example/bundesbrueder/A123",
    );
  },
};

export const Editable: Story = {
  args: {
    title: "Stammdaten",
    rows: [
      { label: "Vorname", value: "Max" },
      { label: "Nachname", value: "Muster" },
    ],
    links: [],
    action: { label: "Bearbeiten", onPress: fn() },
  },
  play: async ({ args, canvas }) => {
    const [button] = canvas.getAllByRole("button", { name: "Bearbeiten" });
    await userEvent.click(button);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const LinkInNewTab: Story = {
  args: {
    links: [
      {
        label: "In neuem Tab öffnen",
        href: "#seite",
        opensInNewTab: true,
      },
    ],
  },
  play: async ({ canvas }) => {
    const [link] = canvas.getAllByRole("link", { name: "In neuem Tab öffnen" });
    await expect(link).toHaveAttribute("target", "_blank");
  },
};

export const WithContent: Story = {
  args: {
    rows: [],
    content: "Weiterer Inhalt, etwa ein Raster von Personen.",
  },
};
