import type { ReactElement } from "react";
import { Link } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  allDay,
  chip,
  icon,
  meta,
  muted,
  oneLine,
  struck,
  timed,
  title,
} from "./atom-chip.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

/**
 * A short entry in a tight space, such as a calendar day, that links to
 * its page when it has href. A timed entry is a small card with a stripe
 * in its tone: meta, such as time and place, above the label, which may
 * take two lines. An all-day entry is tinted with its tone and shows a
 * calendar glyph. isMuted draws it dashed and faint, such as when it is
 * past or called off; isStruck crosses out its label.
 */
export function AtomChip(props: {
  label: string;
  meta?: string;
  href?: string;
  tone?: ChipToneRole;
  isAllDay?: boolean;
  isStruck?: boolean;
  isMuted?: boolean;
}): ReactElement {
  const tone = props.tone ?? "neutral";
  const isAllDay = props.isAllDay === true;
  const className = `${chip} ${isAllDay ? allDay[tone] : timed[tone]} ${props.isMuted === true ? muted : ""}`;
  const label = `${isAllDay ? oneLine : title} ${props.isStruck === true ? struck : ""}`;
  const content = (
    <>
      {isAllDay && <svg className={icon} {...glyphSvgProps(glyphs.calendar)} />}
      {!isAllDay && props.meta !== undefined && (
        <span className={meta}>{props.meta}</span>
      )}
      <span className={label}>{props.label}</span>
    </>
  );
  if (props.href === undefined) {
    return <span className={className}>{content}</span>;
  }
  return (
    <Link className={className} href={props.href}>
      {content}
    </Link>
  );
}
