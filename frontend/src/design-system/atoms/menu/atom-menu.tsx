import { createElement, Fragment, type ReactElement } from "react";
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  chevron,
  icon,
  items,
  menu,
  popover,
  separator,
  triggers,
} from "./atom-menu.css.ts";
import type { MenuItemRole } from "./roles/menu-item-role.ts";
import type { MenuRole } from "./roles/menu-role.ts";

/**
 * An action of a menu: its label, what it does, and whether it destroys.
 * The id must be unique within the menu.
 */
export type MenuAction = {
  readonly id: string;
  readonly label: string;
  readonly onAction: () => void;
  readonly appearance?: MenuItemRole;
};

/**
 * A button that opens a list of actions, such as the actions of a table
 * row. The label names the menu for assistive technology; the icon
 * trigger shows only an ellipsis. Groups of actions are divided by
 * separators. The menu opens with pointer and keyboard, its actions are
 * chosen with the arrow keys, and it closes when an action is chosen.
 */
export function AtomMenu(props: {
  label: string;
  groups: readonly (readonly MenuAction[])[];
  appearance?: MenuRole;
}): ReactElement {
  const appearance = props.appearance ?? "icon";
  return (
    <MenuTrigger>
      <Button
        className={triggers[appearance]}
        aria-label={appearance === "icon" ? props.label : undefined}
      >
        {appearance === "icon" ? (
          <Glyph glyph={glyphs.more} className={icon} />
        ) : (
          <>
            {props.label}
            <Glyph glyph={glyphs.chevronDown} className={chevron} />
          </>
        )}
      </Button>
      <Popover className={popover} placement="bottom end">
        <Menu className={menu} aria-label={props.label}>
          {props.groups.map((group, index) => (
            <Fragment key={group.map((action) => action.id).join(" ")}>
              {index > 0 && <Separator className={separator} />}
              {group.map((action) => (
                <MenuItem
                  key={action.id}
                  id={action.id}
                  className={items[action.appearance ?? "default"]}
                  onAction={action.onAction}
                >
                  {action.label}
                </MenuItem>
              ))}
            </Fragment>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * A decorative glyph in the colour of the text around it.
 */
function Glyph(props: { glyph: IconGlyph; className: string }): ReactElement {
  return (
    // The 24 × 24 grid and the round strokes of width 2 belong to the
    // drawings of the glyphs.
    <svg
      className={props.className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      {props.glyph.nodes.map(([element, attributes]) =>
        createElement(element, {
          key: JSON.stringify(attributes),
          ...attributes,
        }),
      )}
    </svg>
  );
}
