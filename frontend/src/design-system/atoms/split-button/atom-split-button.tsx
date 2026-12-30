import { Fragment, type ReactElement, useRef } from "react";
import {
  Button,
  Group,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { base, icon, roles, spinner } from "../button/atom-button.css.ts";
import type { ButtonState } from "../button/state/button-state.ts";
import type { MenuAction } from "../menu/atom-menu.tsx";
import { items, menu, popover, separator } from "../menu/atom-menu.css.ts";
import {
  group,
  groupStates,
  mainPart,
  menuParts,
} from "./atom-split-button.css.ts";
import type { SplitButtonRole } from "./roles/split-button-role.ts";

/**
 * A button whose main part starts one action with a single click, joined
 * to a menu part that opens a menu of related actions, such as other
 * formats of an export. The label names the main part and the group; the
 * menu part shows only a chevron, and the menu label names it and its
 * menu. Each part is its own stop in the tab order. The menu opens with
 * pointer and keyboard below the group, aligned to its end edge; its
 * actions are chosen with the arrow keys, groups of actions are divided
 * by separators, and it closes when an action is chosen. While pending,
 * the main part shows a spinner and keeps its focus, and the menu part
 * cannot be opened. While disabled, neither part can be pressed.
 */
export function AtomSplitButton(props: {
  label: string;
  onPress: () => void;
  menuLabel: string;
  groups: readonly (readonly MenuAction[])[];
  appearance?: SplitButtonRole;
  state?: ButtonState;
  leadingGlyph?: IconGlyph;
}): ReactElement {
  const appearance = props.appearance ?? "primary";
  const state = props.state ?? "enabled";
  // The menu aligns to the whole group, not only to the menu part.
  const groupRef = useRef<HTMLDivElement>(null);
  return (
    <Group
      ref={groupRef}
      aria-label={props.label}
      className={`${group} ${groupStates[state]}`}
    >
      <Button
        className={`${base} ${roles[appearance]} ${mainPart}`}
        type="button"
        isDisabled={state === "disabled"}
        isPending={state === "pending"}
        onPress={props.onPress}
      >
        {state === "pending" && <span className={spinner} aria-hidden="true" />}
        {props.leadingGlyph !== undefined && (
          <svg className={icon} {...glyphSvgProps(props.leadingGlyph)} />
        )}
        {props.label}
      </Button>
      <MenuTrigger>
        <Button
          className={`${base} ${roles[appearance]} ${menuParts[appearance]}`}
          type="button"
          aria-label={props.menuLabel}
          isDisabled={state !== "enabled"}
        >
          <svg className={icon} {...glyphSvgProps(glyphs.chevronDown)} />
        </Button>
        <Popover
          className={popover}
          triggerRef={groupRef}
          placement="bottom end"
        >
          <Menu className={menu} aria-label={props.menuLabel}>
            {props.groups.map((actions, index) => (
              <Fragment key={actions.map((action) => action.id).join(" ")}>
                {index > 0 && <Separator className={separator} />}
                {actions.map((action) => (
                  <MenuItem
                    key={action.id}
                    id={action.id}
                    className={items[action.appearance ?? "default"]}
                    onAction={action.onAction}
                    isDisabled={action.isDisabled}
                  >
                    {action.label}
                  </MenuItem>
                ))}
              </Fragment>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
    </Group>
  );
}
