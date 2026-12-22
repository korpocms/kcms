import type { ReactElement } from "react";
import { Link } from "react-aria-components";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  allDay,
  chip,
  icon,
  muted,
  struck,
  text,
  timed,
  tones,
} from "./atom-chip.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

/**
 * A short entry in a tight space, such as a calendar day, that links to
 * its page when it has href. A timed entry is tinted with a stripe in
 * its tone; an all-day entry is filled with its tone and shows a
 * calendar glyph. isStruck crosses it out, such as when it is called
 * off; isMuted draws it faint, such as when it is past.
 */
export function AtomChip(props: {
  label: string;
  href?: string;
  tone?: ChipToneRole;
  isAllDay?: boolean;
  isStruck?: boolean;
  isMuted?: boolean;
}): ReactElement {
  const tone = props.tone ?? "neutral";
  const isAllDay = props.isAllDay === true;
  const className = `${chip} ${tones[tone]} ${isAllDay ? allDay[tone] : timed[tone]} ${props.isMuted === true ? muted : ""}`;
  const content = (
    <>
      {isAllDay && <svg className={icon} {...glyphSvgProps(glyphs.calendar)} />}
      <span className={`${text} ${props.isStruck === true ? struck : ""}`}>
        {props.label}
      </span>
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
