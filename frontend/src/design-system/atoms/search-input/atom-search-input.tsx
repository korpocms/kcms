import type { ReactElement } from "react";
import { Input } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { group, icon, input } from "./atom-search-input.css.ts";

/**
 * The input of a search field with a magnifier at its start. It takes its
 * value and label from the search field it is placed in; Escape clears it.
 * placeholder shows while it is empty, such as "Semester suchen".
 */
export function AtomSearchInput(props: { placeholder?: string }): ReactElement {
  return (
    <div className={group}>
      <svg className={icon} {...glyphSvgProps(glyphs.search)} />
      <Input className={input} placeholder={props.placeholder} />
    </div>
  );
}
