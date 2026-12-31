import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent } from "storybook/test";
import { glyphs } from "../../icons/glyphs.ts";
import { narrow, wide } from "./org-history-section.stories.css.ts";
import {
  type HistoryEntry,
  OrgHistorySection,
} from "./org-history-section.tsx";

const rhenoPalatia: HistoryEntry = {
  id: "rheno-palatia",
  record: {
    name: "KStV Rheno-Palatia Köln",
    href: "#rheno-palatia",
    mark: {
      kind: "band",
      segments: [
        { units: 9, colour: "#1f4e9c" },
        { units: 9, colour: "#ffffff" },
        { units: 9, colour: "#d4a017" },
      ],
      label: "Blau-Weiß-Gold",
    },
  },
  period: "seit WS 2014/15",
  steps: [
    { date: "WS 2014/15", title: "Rezeption" },
    { date: "SoSe 2016", title: "Burschung" },
    { date: "SoSe 2020", title: "Philistrierung" },
  ],
};

const alania: HistoryEntry = {
  id: "alania",
  record: {
    name: "AV Alania Bonn",
    href: "#alania",
    mark: {
      kind: "band",
      segments: [
        { units: 9, colour: "#1e7b34" },
        { units: 9, colour: "#ffffff" },
        { units: 9, colour: "#c8102e" },
      ],
      label: "Grün-Weiß-Rot",
    },
  },
  period: "WS 2010/11 – SoSe 2013",
  badge: "ehemalig",
  steps: [
    { date: "WS 2010/11", title: "Rezeption" },
    { date: "WS 2011/12", title: "Burschung" },
  ],
};

const kleeblatt: HistoryEntry = {
  id: "kleeblatt",
  record: {
    name: "Ortszirkel Kleeblatt Bonn",
    href: "#kleeblatt",
    mark: { kind: "glyph", glyph: glyphs.handshake },
  },
  period: "seit SoSe 2021",
  steps: [{ date: "SoSe 2021", title: "Beitritt" }],
};

const meta = {
  title: "Organisms/HistorySection",
  component: OrgHistorySection,
  args: {
    title: "Weitere Mitgliedschaften",
    emptyText: "Noch keine weiteren Mitgliedschaften.",
    entries: [rhenoPalatia, alania, kleeblatt],
  },
} satisfies Meta<typeof OrgHistorySection>;

export default meta;

type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    const [link] = canvas.getAllByRole("link", {
      name: "KStV Rheno-Palatia Köln",
    });
    await expect(link).toHaveAttribute("href", "#rheno-palatia");
  },
};

/** On a wide card, the steps stand below the name. */
export const Editable: Story = {
  args: {
    action: { label: "Hinzufügen", onPress: fn() },
    entries: [rhenoPalatia, alania, kleeblatt].map((entry) => ({
      ...entry,
      action: { label: "Bearbeiten", onPress: fn() },
    })),
  },
  render: (args) => (
    <div className={wide}>
      <OrgHistorySection {...args} />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const [add] = canvas.getAllByRole("button", { name: "Hinzufügen" });
    await userEvent.click(add);
    await expect(args.action?.onPress).toHaveBeenCalledTimes(1);
    const [edit] = canvas.getAllByRole("button", {
      name: "Bearbeiten: AV Alania Bonn",
    });
    await userEvent.click(edit);
    await expect(args.entries[0].action?.onPress).not.toHaveBeenCalled();
    await expect(args.entries[1].action?.onPress).toHaveBeenCalledTimes(1);
    const [name] = canvas.getAllByRole("link", {
      name: "KStV Rheno-Palatia Köln",
    });
    const [date] = canvas.getAllByText("SoSe 2016");
    await expect(Math.abs(left(date) - left(name))).toBeLessThan(1);
  },
};

/** On a narrow card, such as on a phone, the steps start at its edge. */
export const Narrow: Story = {
  args: Editable.args,
  render: (args) => (
    <div className={narrow}>
      <OrgHistorySection {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const [title] = canvas.getAllByRole("heading", {
      name: "Weitere Mitgliedschaften",
    });
    const [date] = canvas.getAllByText("SoSe 2016");
    await expect(Math.abs(left(date) - left(title))).toBeLessThan(1);
  },
};

export const Empty: Story = {
  args: { entries: [], action: { label: "Hinzufügen", onPress: fn() } },
  play: async ({ canvas }) => {
    await expect(
      canvas.getAllByText("Noch keine weiteren Mitgliedschaften.")[0],
    ).toBeVisible();
  },
};

/** One record without colours, one whose mark is still loading. */
export const WithoutColours: Story = {
  args: {
    entries: [
      kleeblatt,
      {
        ...alania,
        record: { name: "AV Alania Bonn", mark: { kind: "pending" } },
      },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("img")).toHaveLength(0);
    const [linked] = canvas.getAllByRole("link", {
      name: "Ortszirkel Kleeblatt Bonn",
    });
    const [plain] = canvas.getAllByRole("heading", { name: "AV Alania Bonn" });
    await expect(left(plain)).toBe(left(linked));
  },
};

export const Former: Story = {
  args: { entries: [alania] },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("ehemalig")[0]).toBeVisible();
  },
};

/** Two steps share a date, one of them with a note. */
export const RepeatedDate: Story = {
  args: {
    entries: [
      {
        ...rhenoPalatia,
        steps: [
          { date: "WS 2016/17", title: "Burschung" },
          {
            date: "WS 2016/17",
            title: "Consenior",
            note: "Im Jubiläumssemester",
          },
          { date: "SoSe 2020", title: "Philistrierung" },
        ],
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const [steps] = canvasElement.querySelectorAll("dl");
    await expect(
      [...steps.querySelectorAll("dt")].map((date) => date.textContent),
    ).toEqual(["WS 2016/17", "WS 2016/17", "SoSe 2020"]);
    await expect(steps).toHaveTextContent("Im Jubiläumssemester");
  },
};

/** Neither a period nor steps are known yet. */
export const WithoutSteps: Story = {
  args: { entries: [{ ...rhenoPalatia, period: "", steps: [] }] },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll("dl")).toHaveLength(0);
  },
};

/** Long texts wrap and leave the action its room. */
export const LongNames: Story = {
  args: {
    entries: [
      {
        ...alania,
        record: {
          ...alania.record,
          name: "Katholischer Studentenverein Rheno-Borussia-Nibelungia zu Bonn",
        },
        steps: [
          {
            date: "WS 2010/11",
            title: "Verleihung des Bandes durch den Philisterkonvent",
            note: "Auf Vorschlag der Aktivitas, gemeinsam mit drei weiteren Bundesbrüdern",
          },
        ],
        action: { label: "Bearbeiten", onPress: fn() },
      },
    ],
  },
  render: Narrow.render,
  play: async ({ canvas }) => {
    const [title] = canvas.getAllByRole("heading", {
      name: "Weitere Mitgliedschaften",
    });
    const [edit] = canvas.getAllByRole("button", { name: /^Bearbeiten: / });
    const header = title.parentElement?.getBoundingClientRect();
    await expect(edit.getBoundingClientRect().right).toBeLessThanOrEqual(
      header?.right ?? 0,
    );
  },
};

function left(element: HTMLElement): number {
  return element.getBoundingClientRect().left;
}
