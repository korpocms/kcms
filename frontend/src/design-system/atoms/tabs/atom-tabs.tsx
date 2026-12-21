import type { ReactElement, ReactNode } from "react";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components";
import { list, panel, tab, tabs } from "./atom-tabs.css.ts";

/**
 * A tab and the content it shows. The id must be unique within the tabs.
 */
export type TabsItem = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

/**
 * Views of the same record side by side, of which one is shown at a time.
 * The label names the tab list for assistive technology. The first tab is
 * shown unless selectedId says otherwise; the arrow keys move between the
 * tabs. Without onSelectionChange the tabs keep their selection
 * themselves.
 */
export function AtomTabs(props: {
  label: string;
  items: readonly TabsItem[];
  selectedId?: string;
  onSelectionChange?: (id: string) => void;
}): ReactElement {
  const onSelectionChange = props.onSelectionChange;
  return (
    <Tabs
      className={tabs}
      selectedKey={props.selectedId}
      onSelectionChange={
        onSelectionChange === undefined
          ? undefined
          : (key) => onSelectionChange(String(key))
      }
    >
      <TabList className={list} aria-label={props.label}>
        {props.items.map((item) => (
          <Tab key={item.id} id={item.id} className={tab}>
            {item.label}
          </Tab>
        ))}
      </TabList>
      {props.items.map((item) => (
        <TabPanel key={item.id} id={item.id} className={panel}>
          {item.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}
