import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomToggleGroup } from "../../atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../icons/glyphs.ts";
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

/** A view switch lines up with the buttons beside it. */
export const WithViewSwitch: Story = {
  args: {
    title: "Veranstaltungen",
    description: "WS 2026/27",
    primaryAction: { label: "Termin anlegen", onPress: fn() },
    controls: (
      <>
        <AtomButton label="Heute" appearance="secondary" />
        <AtomToggleGroup
          label="Ansicht"
          options={[
            { id: "calendar", label: "Kalender", glyph: glyphs.calendar },
            { id: "list", label: "Liste", glyph: glyphs.list },
          ]}
          selectedId="calendar"
          onChange={fn()}
        />
        <AtomToggleGroup
          label="Zeitraum"
          options={[
            {
              id: "month",
              label: "Monat",
              glyph: glyphs.calendar,
              showLabel: true,
            },
            { id: "year", label: "Jahr" },
          ]}
          selectedId="month"
          onChange={fn()}
        />
      </>
    ),
  },
  play: async ({ canvas }) => {
    const [today] = canvas.getAllByRole("button", { name: "Heute" });
    for (const name of ["Ansicht", "Zeitraum"]) {
      const [group] = canvas.getAllByRole("radiogroup", { name });
      await expect(group.getBoundingClientRect().height).toBe(
        today.getBoundingClientRect().height,
      );
    }
  },
};
