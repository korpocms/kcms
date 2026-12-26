import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { fn } from "storybook/test";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { OrgPageHeader } from "../page-header/org-page-header.tsx";
import {
  statusFilter,
  visibilityFilter,
} from "../search-filter/org-search-filter.stories-data.ts";
import { OrgListToolbar } from "./org-list-toolbar.tsx";

const NAMES = Array.from({ length: 60 }, (_, index) => `Eintrag ${index + 1}`);

function Page(props: { title: string; toolbar: ReactElement }): ReactElement {
  return (
    <div>
      <OrgPageHeader
        title={props.title}
        primaryAction={{ label: "Hochladen", onPress: fn() }}
      />
      {props.toolbar}
      {NAMES.map((name) => (
        <AtomText key={name} text={name} font="body" element="p" />
      ))}
    </div>
  );
}

const SHORTCUT = { apple: "⌘F", other: "Strg+F" };

const meta = {
  title: "Organisms/ListToolbar",
  component: OrgListToolbar,
  parameters: { screenshot: { widths: [390, 1280] } },
  args: {
    search: {
      label: "Mitglieder suchen",
      shortcutLabels: SHORTCUT,
      placeholder: "Mitglieder suchen, z. B. Max status:Fux",
      query: "",
      onQueryChange: fn(),
    },
    filter: statusFilter,
  },
} satisfies Meta<typeof OrgListToolbar>;

export default meta;

type Story = StoryObj<typeof meta>;

/**
 * Below the page header, above a long list: while the list scrolls, the
 * bar stays at the top of the screen.
 */
export const SearchAndFilter: Story = {
  render: (args) => (
    <Page title="Mitglieder" toolbar={<OrgListToolbar {...args} />} />
  ),
};

/** Only a filter, such as in an album, with how many photos it shows. */
export const FilterOnly: Story = {
  args: {
    search: undefined,
    result: { text: "12 von 48 Fotos" },
    filter: visibilityFilter(["public"]),
  } as Story["args"],
  render: (args) => (
    <Page title="Weihnachtskneipe" toolbar={<OrgListToolbar {...args} />} />
  ),
};
