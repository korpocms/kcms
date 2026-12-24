import { Fragment, type ReactElement, type ReactNode, useRef } from "react";
import { useLink } from "react-aria";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  active,
  appearances,
  details as detailsText,
  glyph as glyphStyle,
  glyphTile,
  moreGlyph,
  text,
  title as titleText,
} from "./atom-result-option.css.ts";
import type { ResultOptionRole } from "./roles/result-option-role.ts";

/**
 * An option of a list of results that is a link to the result, for a
 * list that an input controls as a combobox. The option never takes the
 * focus: the input keeps it and names the active option, which is drawn
 * set apart. title, such as a name with the matched parts emphasised,
 * is the first line; details, such as texts or texts with matched parts
 * emphasised, follow muted on a second line, separated by dots. glyph, such as what kind of thing the result is, sits in a tile
 * before them. Hovering the option makes it the active one.
 */
export function AtomResultOption(props: {
  id: string;
  href: string;
  title: ReactNode;
  details?: readonly ReactNode[];
  glyph?: IconGlyph;
  appearance?: ResultOptionRole;
  isActive: boolean;
  onHover: () => void;
}): ReactElement {
  const ref = useRef<HTMLAnchorElement>(null);
  const { linkProps } = useLink({ href: props.href }, ref);
  const appearance = props.appearance ?? "result";
  const details = props.details ?? [];
  return (
    <a
      {...linkProps}
      ref={ref}
      id={props.id}
      href={props.href}
      role="option"
      aria-selected={props.isActive}
      tabIndex={-1}
      className={`${appearances[appearance]} ${props.isActive ? active : ""}`}
      onPointerMove={props.isActive ? undefined : props.onHover}
    >
      {props.glyph !== undefined && (
        <span className={glyphTile}>
          <svg className={glyphStyle} {...glyphSvgProps(props.glyph)} />
        </span>
      )}
      <span className={text}>
        <span className={titleText}>{props.title}</span>
        {details.length > 0 && (
          <span className={detailsText}>
            {details.map((detail, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: details have no identity besides their place.
              <Fragment key={index}>
                {index > 0 && " · "}
                {detail}
              </Fragment>
            ))}
          </span>
        )}
      </span>
      {appearance === "more" && (
        <svg className={moreGlyph} {...glyphSvgProps(glyphs.chevronRight)} />
      )}
    </a>
  );
}
