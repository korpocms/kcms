import type { ReactElement } from "react";
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { menu, popover } from "../menu/atom-menu.css.ts";
import {
  chevron,
  icon,
  trigger,
  triggerRoles,
} from "../popover/atom-popover.css.ts";
import { choice, mark } from "./atom-choice-menu.css.ts";

/**
 * A button that shows the chosen one of a few options and opens a menu to
 * choose another, such as what a calendar shows. label says what is
 * chosen, such as "Anzeigen"; before the chosen option, it
 * names the button and its menu for assistive technology. The chosen option is
 * ticked; choosing one calls onChange with its id and closes the menu.
 */
export function AtomChoiceMenu<Id extends string>(props: {
  label: string;
  glyph: IconGlyph;
  options: readonly { readonly id: Id; readonly label: string }[];
  selectedId: Id;
  onChange: (id: Id) => void;
}): ReactElement {
  const chosen =
    props.options.find((option) => option.id === props.selectedId)?.label ?? "";
  return (
    <MenuTrigger>
      <Button
        className={`${trigger} ${triggerRoles.secondary}`}
        aria-label={`${props.label}: ${chosen}`}
      >
        <svg className={icon} {...glyphSvgProps(props.glyph)} />
        {chosen}
        <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
      </Button>
      <Popover className={popover} placement="bottom start">
        <Menu
          className={menu}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[props.selectedId]}
        >
          {props.options.map((option) => (
            <MenuItem
              key={option.id}
              id={option.id}
              className={choice}
              textValue={option.label}
              onAction={() => props.onChange(option.id)}
            >
              {({ isSelected }) => (
                <>
                  <span className={mark}>
                    {isSelected && (
                      <svg className={icon} {...glyphSvgProps(glyphs.check)} />
                    )}
                  </span>
                  {option.label}
                </>
              )}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
