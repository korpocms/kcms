import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactElement } from "react";
import { fn } from "storybook/test";
import { AtomBadge } from "../atoms/badge/atom-badge.tsx";
import { AtomButton } from "../atoms/button/atom-button.tsx";
import { AtomText } from "../atoms/text/atom-text.tsx";
import { MolRadioGroup } from "../molecules/radio-group/mol-radio-group.tsx";
import {
  card,
  focusRing,
  ground,
  mutedSurface,
  people,
  sample,
} from "./brand-colors.css.ts";
import { OrgPersonGrid } from "./person-grid/org-person-grid.tsx";

/**
 * The colours that follow the brand, once per brand: the primary colour
 * on the primary button, a selected row and option, and the focus ring,
 * and the grey in its hue on the ground, a card, a muted surface, and
 * their text. Each story sets the global brand, which the toolbar sets
 * for all other stories.
 */
const meta = {
  title: "Foundations/BrandColors",
  render: () => <BrandSample />,
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

export const Violet: Story = { globals: { brand: "violet" } };

export const DarkRed: Story = { globals: { brand: "darkred" } };

export const Pink: Story = { globals: { brand: "pink" } };

export const LightGreen: Story = { globals: { brand: "lightgreen" } };

export const Green: Story = { globals: { brand: "green" } };

export const Blue: Story = { globals: { brand: "blue" } };

export const LightBlue: Story = { globals: { brand: "lightblue" } };

export const Graphite: Story = { globals: { brand: "graphite" } };

function BrandSample(): ReactElement {
  return (
    <div className={sample}>
      <AtomButton label="Speichern" appearance="primary" onPress={fn()} />
      <div className={focusRing}>
        <AtomButton label="Im Fokus" appearance="primary" onPress={fn()} />
      </div>
      <div className={people}>
        <OrgPersonGrid
          label="Mitglieder"
          layout="row"
          emptyText="Keine Mitglieder."
          selectedId="1"
          groups={[
            {
              id: "members",
              people: [
                { id: "1", name: "Max Beispiel", href: "#1" },
                { id: "2", name: "Paul Muster", href: "#2" },
              ],
            },
          ]}
        />
      </div>
      <MolRadioGroup
        label="Status"
        options={[
          { value: "active", label: "Aktiv" },
          { value: "inactive", label: "Inaktiv" },
        ]}
        value="active"
        onChange={fn()}
      />
      <AtomBadge label="Neu" tone="primary" />
      <div className={ground}>
        <div className={card}>
          <AtomText text="Text auf einer Karte" font="body" />
          <AtomText text="Gedämpfter Text" font="body" color="muted" />
          <div className={mutedSurface}>
            <AtomText text="Gedämpfte Fläche" font="body" />
          </div>
        </div>
      </div>
    </div>
  );
}
