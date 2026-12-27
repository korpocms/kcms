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
  selected,
  struck,
  timed,
  title,
} from "./atom-chip.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

/**
 * A short entry in a tight space, such as a calendar day, that links to
 * its page when it has href. A timed entry is a small card with a stripe
 * in its tone: the label, which may take two lines, above meta, such as
 * time and place. An all-day entry is tinted with its tone and shows a
 * calendar glyph. isMuted draws it dashed and faint, such as when it is
 * past or called off; isStruck crosses out its label. isSelected fills it
 * with the primary colour, such as the entry open in a panel.
 */
export function AtomChip(props: {
  label: string;
  meta?: string;
  href?: string;
  tone?: ChipToneRole;
  isAllDay?: boolean;
  isStruck?: boolean;
  isMuted?: boolean;
  isSelected?: boolean;
}): ReactElement {
  const tone = props.tone ?? "neutral";
  const isAllDay = props.isAllDay === true;
  // Tells assistive technology which entry the record panel shows.
  const current = props.isSelected === true ? "true" : undefined;
  const className = `${chip} ${isAllDay ? allDay[tone] : timed[tone]} ${props.isMuted === true ? muted : ""} ${props.isSelected === true ? selected : ""}`;
  const label = `${isAllDay ? oneLine : title} ${props.isStruck === true ? struck : ""}`;
  const content = (
    <>
      {isAllDay && <svg className={icon} {...glyphSvgProps(glyphs.calendar)} />}
      <span className={label}>{props.label}</span>
      {!isAllDay && props.meta !== undefined && (
        <span className={meta}>{props.meta}</span>
      )}
    </>
  );
  if (props.href === undefined) {
    return (
      <span className={className} aria-current={current}>
        {content}
      </span>
    );
  }
  return (
    <Link className={className} href={props.href} aria-current={current}>
      {content}
    </Link>
  );
}
