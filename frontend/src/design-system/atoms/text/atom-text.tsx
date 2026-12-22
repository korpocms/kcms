import type { ReactElement } from "react";
import { base, colors, fonts, struck } from "./atom-text.css.ts";
import type { TextColorRole } from "./roles/text-color-role.ts";
import type { TextElementRole } from "./roles/text-element-role.ts";
import type { TextFontRole } from "./roles/text-font-role.ts";

/**
 * A text in one of the design system's text styles and colours. The
 * element decides what the text is for assistive technology, such as a
 * heading, independently of how it looks. isStruck crosses the text
 * out, such as the title of something called off.
 */
export function AtomText(props: {
  text: string;
  font: TextFontRole;
  color?: TextColorRole;
  element?: TextElementRole;
  isStruck?: boolean;
}): ReactElement {
  const Element = props.element ?? "span";
  return (
    <Element
      className={`${base} ${fonts[props.font]} ${colors[props.color ?? "default"]} ${props.isStruck === true ? struck : ""}`}
    >
      {props.text}
    </Element>
  );
}
