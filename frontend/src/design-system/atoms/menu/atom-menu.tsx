import { Fragment, type ReactElement, type ReactNode } from "react";
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  chevron,
  description,
  icon,
  items,
  itemsWithDescription,
  menu,
  popover,
  separator,
  triggerContent,
  triggerWidePopover,
  triggers,
} from "./atom-menu.css.ts";
import type { MenuItemRole } from "./roles/menu-item-role.ts";
import type { MenuRole } from "./roles/menu-role.ts";

/**
 * An action of a menu: its label, what it does, and whether it destroys.
 * The id must be unique within the menu. A disabled action stays visible
 * but cannot be chosen. description, such as why an action is disabled,
 * stands muted below the label.
 */
export type MenuAction = {
  readonly id: string;
  readonly label: string;
  readonly onAction: () => void;
  readonly appearance?: MenuItemRole;
  readonly isDisabled?: boolean;
  readonly description?: string;
};

/**
 * A button that opens a list of actions, such as the actions of a table
 * row. The label names the menu for assistive technology; the icon
 * trigger shows only an ellipsis, and the block trigger shows trigger
 * instead of the label, which must then name the button, and opens a menu
 * as wide as itself. Groups of actions are divided by
 * separators. The menu opens with pointer and keyboard, its actions are
 * chosen with the arrow keys, and it closes when an action is chosen.
 */
export function AtomMenu(props: {
  label: string;
  groups: readonly (readonly MenuAction[])[];
  appearance?: MenuRole;
  trigger?: ReactNode;
}): ReactElement {
  const appearance = props.appearance ?? "icon";
  return (
    <MenuTrigger>
      <Button
        className={triggers[appearance]}
        aria-label={appearance === "icon" ? props.label : undefined}
      >
        {triggerOf(appearance, props.label, props.trigger)}
      </Button>
      <Popover
        className={appearance === "block" ? triggerWidePopover : popover}
        placement={appearance === "block" ? "top start" : "bottom end"}
      >
        <Menu className={menu} aria-label={props.label}>
          {props.groups.map((group, index) => (
            <Fragment key={group.map((action) => action.id).join(" ")}>
              {index > 0 && <Separator className={separator} />}
              {group.map((action) => (
                <MenuItem
                  key={action.id}
                  id={action.id}
                  className={
                    action.description === undefined
                      ? items[action.appearance ?? "default"]
                      : itemsWithDescription[action.appearance ?? "default"]
                  }
                  textValue={action.label}
                  onAction={action.onAction}
                  isDisabled={action.isDisabled}
                >
                  {action.description === undefined ? (
                    action.label
                  ) : (
                    // The reason is part of the name, as it is read
                    // together with the label.
                    <>
                      {action.label}{" "}
                      <span className={description}>{action.description}</span>
                    </>
                  )}
                </MenuItem>
              ))}
            </Fragment>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

function triggerOf(
  appearance: MenuRole,
  label: string,
  trigger: ReactNode,
): ReactNode {
  switch (appearance) {
    case "icon":
      return <svg className={icon} {...glyphSvgProps(glyphs.more)} />;
    case "button":
      return (
        <>
          {label}
          <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
        </>
      );
    case "block":
      return (
        <>
          <span className={triggerContent}>{trigger}</span>
          <svg className={chevron} {...glyphSvgProps(glyphs.chevronUpDown)} />
        </>
      );
  }
}
