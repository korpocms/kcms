import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent } from "storybook/test";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomToggleGroup } from "../../atoms/toggle-group/atom-toggle-group.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { OrgPageHeader } from "./org-page-header.tsx";

const onCreate = fn();

const meta = {
  title: "Organisms/PageHeader",
  component: OrgPageHeader,
  args: {
    title: "Mitglieder",
    description: "Alle Mitglieder des Bundes mit Status und Semester.",
    primaryAction: { label: "Mitglied anlegen", onPress: onCreate },
  },
} satisfies Meta<typeof OrgPageHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const WithPrimaryAction: Story = {
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByRole("heading", { level: 1, name: "Mitglieder" }),
    ).toHaveLength(2);
    const [action] = canvas.getAllByRole("button", {
      name: "Mitglied anlegen",
    });
    await userEvent.click(action);
    await expect(onCreate).toHaveBeenCalledTimes(1);
  },
};

export const Full: Story = {
  args: {
    title: "Max Mustermann",
    description: "Aktiv seit dem Wintersemester 2023/24.",
    back: { label: "Mitglieder", onPress: fn() },
    primaryAction: { label: "Bearbeiten", onPress: fn() },
    secondaryActions: [{ label: "Exportieren", onPress: fn() }],
  },
};

/** An upload action opens the browser's picker instead of pressing. */
export const WithUploadAction: Story = {
  args: {
    title: "2026",
    back: { label: "Bierwart", onPress: fn() },
    primaryAction: {
      kind: "upload",
      label: "Hochladen",
      accept: "any",
      isMultiple: true,
      onSelect: fn(),
    },
    secondaryActions: [
      { label: "Ordnerinfo", onPress: fn() },
      { label: "Auswählen", onPress: fn(), state: "disabled" },
    ],
  },
};

/** A split button keeps related actions behind its menu part. */
export const WithSplitAction: Story = {
  args: {
    title: "Korporationen",
    primaryAction: {
      kind: "split",
      label: "Eintrag anlegen",
      onPress: onCreate,
      menuLabel: "Weitere Aktionen",
      groups: [
        [
          { id: "import", label: "Aus Datei importieren", onAction: fn() },
          { id: "palette", label: "Farbpalette", onAction: fn() },
        ],
      ],
    },
  },
  play: async ({ canvas }) => {
    const [menu] = canvas.getAllByRole("button", { name: "Weitere Aktionen" });
    await userEvent.click(menu);
    await expect(
      await screen.findByRole("menuitem", { name: "Farbpalette" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
  },
};

/** Badges follow the title; a called-off event is crossed out. */
export const WithBadges: Story = {
  args: {
    title: "Weihnachtskneipe",
    description: "Sa, 16.01.2027, 20 Uhr c.t.",
    isTitleStruck: true,
    badges: [
      { label: "abgesagt", tone: "danger" },
      { label: "öffentlich", tone: "primary" },
    ],
    back: { label: "Veranstaltungen", onPress: fn() },
    primaryAction: undefined,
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

/** The date of an event leads its title. */
export const WithLeadingDate: Story = {
  args: {
    title: "Weihnachtskneipe",
    description: "Sa, 16.01.2027, 20 Uhr c.t.",
    leading: { kind: "date", day: "16", month: "Jan." },
    badges: [{ label: "öffentlich", tone: "primary" }],
    back: { label: "Veranstaltungen", onPress: fn() },
    primaryAction: undefined,
  },
};

export const WithLeadingGlyph: Story = {
  args: {
    title: "Protokolle",
    leading: { kind: "glyph", glyph: glyphs.folder },
    primaryAction: undefined,
  },
};

/** The count follows the title, muted. */
export const WithCount: Story = {
  args: { title: "Personen", count: "13 Personen", description: undefined },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("13 Personen")).toHaveLength(2);
  },
};

const onDelete = fn();

export const WithMenu: Story = {
  args: {
    title: "125. Stiftungsfest",
    description: "Sa, 15.05.2027, 19 Uhr s.t.",
    primaryAction: undefined,
    secondaryActions: [{ label: "Bearbeiten", onPress: fn() }],
    menu: {
      label: "Aktionen für 125. Stiftungsfest",
      groups: [
        [
          {
            id: "delete",
            label: "Löschen",
            onAction: onDelete,
            appearance: "danger",
          },
        ],
      ],
    },
  },
  play: async ({ canvas }) => {
    const [trigger] = canvas.getAllByRole("button", {
      name: "Aktionen für 125. Stiftungsfest",
    });
    await userEvent.click(trigger);
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Löschen" }),
    );
    await expect(onDelete).toHaveBeenCalledTimes(1);
  },
};
