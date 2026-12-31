import type { ReactElement, ReactNode } from "react";
import { Link } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { base, leading, muted, roles, struck } from "./atom-link.css.ts";
import type { LinkRole } from "./roles/link-role.ts";

/**
 * A link to another page, labelled with a text or, such as for a name
 * with the parts that matched a search emphasised, richer content. The current page's link in a navigation tells
 * assistive technology that it is the current page and is highlighted.
 * accessibleLabel replaces the name assistive technology reads; it must
 * contain the visible label. glyph, such as the icon of an area in a
 * navigation, is drawn before the label as decoration. trailing, such as
 * a badge, sits inside the link after the label. With opensInNewTab the page opens in a new tab
 * without access to this one. isStruck crosses the label out, such as
 * for something called off. isQuiet sets it back in muted text, such as
 * for the name of a card that matters less than those around it.
 * isSelected tells assistive technology that
 * the link's record is the one open beside it, such as in a record panel;
 * the surrounding card or row shows it. As a glyph link it shows only its glyph,
 * and a label that is text names it for assistive technology.
 */
export function AtomLink(props: {
  label: ReactNode;
  href: string;
  appearance?: LinkRole;
  glyph?: IconGlyph;
  isCurrent?: boolean;
  accessibleLabel?: string;
  trailing?: ReactNode;
  opensInNewTab?: boolean;
  isStruck?: boolean;
  isQuiet?: boolean;
  isSelected?: boolean;
}): ReactElement {
  const newTab = props.opensInNewTab === true;
  const glyphOnly = props.appearance === "glyph";
  return (
    <Link
      className={`${base} ${roles[props.appearance ?? "inline"]} ${props.isStruck === true ? struck : ""} ${props.isQuiet === true ? muted : ""}`}
      href={props.href}
      target={newTab ? "_blank" : undefined}
      rel={newTab ? "noopener noreferrer" : undefined}
      aria-current={currentOf(props.isCurrent, props.isSelected)}
      aria-label={
        props.accessibleLabel ??
        (glyphOnly && typeof props.label === "string" ? props.label : undefined)
      }
    >
      {props.glyph ? (
        <svg className={leading} {...glyphSvgProps(props.glyph)} />
      ) : null}
      {glyphOnly ? null : props.label}
      {/* Keeps the visible text "Registrierungen 3" part of the accessible name. */}
      {props.trailing ? " " : null}
      {props.trailing}
    </Link>
  );
}

function currentOf(
  isCurrent: boolean | undefined,
  isSelected: boolean | undefined,
): "page" | "true" | undefined {
  if (isCurrent === true) {
    return "page";
  }
  return isSelected === true ? "true" : undefined;
}
