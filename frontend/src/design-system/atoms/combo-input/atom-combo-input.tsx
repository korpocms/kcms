import type { ReactElement } from "react";
import {
  Button,
  Input,
  ListBox,
  ListBoxItem,
  Popover,
} from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { input } from "../input/atom-input.css.ts";
import {
  chevron,
  control,
  list,
  mark,
  option,
  popover,
  toggle,
} from "./atom-combo-input.css.ts";

/** An option of the list, as the combo box holds it. */
export type ComboOption = { readonly id: string; readonly name: string };

/**
 * The input of a field that picks one of a list, with a chevron that
 * opens the list and a tick on the chosen option. It must be placed in a
 * combo box, which holds the options, controls the choice, and filters
 * the list.
 */
export function AtomComboInput(): ReactElement {
  return (
    <>
      <div className={control}>
        <Input className={input} />
        <Button className={toggle}>
          <svg className={chevron} {...glyphSvgProps(glyphs.chevronDown)} />
        </Button>
      </div>
      <Popover className={popover}>
        <ListBox className={list}>
          {(item: ComboOption) => (
            <ListBoxItem className={option} id={item.id} textValue={item.name}>
              {({ isSelected }) => (
                <>
                  {item.name}
                  {isSelected && (
                    <svg className={mark} {...glyphSvgProps(glyphs.check)} />
                  )}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </>
  );
}
