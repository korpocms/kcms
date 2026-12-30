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
  optionLabel,
  popover,
  swatch,
  swatchHatching,
  swatchMissing,
  swatchOutline,
  toggle,
} from "./atom-combo-input.css.ts";

/**
 * An option of the list, as the combo box holds it. swatch, a CSS colour
 * such as "#1B7A3E", leads its name as a small square, hatched for null;
 * without swatch the name stands alone.
 */
export type ComboOption = {
  readonly id: string;
  readonly name: string;
  readonly swatch?: string | null;
};

// The lines of a hatched swatch, at 45 degrees across a square of 16 units.
const HATCHING = "M-12 16L4 0M-6 16L10 0M0 16L16 0M6 16L22 0M12 16L28 0";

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
                  <span className={optionLabel}>
                    {item.swatch !== undefined && (
                      <OptionSwatch colour={item.swatch} />
                    )}
                    {item.name}
                  </span>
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

// The colour as a small square with an outline, so a white one shows on
// a white surface; without a colour, the surface crossed by lines.
function OptionSwatch(props: { colour: string | null }): ReactElement {
  return (
    <svg className={swatch} viewBox="0 0 16 16" aria-hidden="true">
      {props.colour === null ? (
        <>
          <rect className={swatchMissing} width="16" height="16" />
          <path className={swatchHatching} d={HATCHING} />
        </>
      ) : (
        <rect width="16" height="16" fill={props.colour} />
      )}
      <rect
        className={swatchOutline}
        width="16"
        height="16"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
