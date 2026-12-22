import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { OrgPageHeader } from "./org-page-header.tsx";

const meta = {
  title: "Organisms/PageHeader",
  component: OrgPageHeader,
  args: {
    title: "Mitglieder",
    description: "Alle Mitglieder des Bundes mit Status und Semester.",
    primaryAction: { label: "Mitglied anlegen", onPress: fn() },
  },
} satisfies Meta<typeof OrgPageHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithPrimaryAction: Story = {
  play: async ({ args, canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Mitglieder" }),
    ).toHaveLength(2);
    const [action] = canvas.getAllByRole("button", {
      name: "Mitglied anlegen",
    });
    await userEvent.click(action);
    await expect(args.primaryAction?.onPress).toHaveBeenCalledTimes(1);
  },
};

export const Full: Story = {
  args: {
    title: "Max Mustermann",
    description: "Aktiv seit dem Wintersemester 2023/24.",
    breadcrumbs: {
      label: "Pfad",
      items: [
        { label: "Mitglieder", href: "#mitglieder" },
        { label: "Max Mustermann", href: "#max-mustermann" },
      ],
    },
    primaryAction: { label: "Bearbeiten", onPress: fn() },
    secondaryActions: [{ label: "Exportieren", onPress: fn() }],
  },
};

export const TitleOnly: Story = {
  args: { description: undefined, primaryAction: undefined },
};

export const Narrow: Story = {
  args: Full.args,
  parameters: { screenshot: { widths: [390, 1280] } },
};

/** Controls such as a view switch sit at the end of the row. */
export const WithControls: Story = {
  args: {
    title: "Veranstaltungen",
    description: "WS 2026/27",
    controls: <AtomButton label="Heute" appearance="secondary" />,
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("button", { name: "Heute" })[0],
    ).toBeVisible();
  },
};

/** A highlight follows the description in stronger type. */
export const WithHighlight: Story = {
  args: {
    title: "Veranstaltungen",
    description: "WS 2026/27",
    highlight: "Dezember 2026",
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Dezember 2026")[0]).toBeVisible();
  },
};
