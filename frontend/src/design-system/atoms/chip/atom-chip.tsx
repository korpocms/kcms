import type { ReactElement } from "react";
import { Link } from "react-aria-components";
import { chip, muted, struck, tones } from "./atom-chip.css.ts";
import type { ChipToneRole } from "./roles/chip-tone-role.ts";

/**
 * A short entry in a tight space, such as a calendar day, that links to
 * its page when it has href. isStruck crosses it out, such as when it is
 * called off; isMuted draws it dashed and faint, such as when it is past.
 */
export function AtomChip(props: {
  label: string;
  href?: string;
  tone?: ChipToneRole;
  isStruck?: boolean;
  isMuted?: boolean;
}): ReactElement {
  const className = `${chip} ${tones[props.tone ?? "neutral"]} ${props.isStruck === true ? struck : ""} ${props.isMuted === true ? muted : ""}`;
  if (props.href === undefined) {
    return <span className={className}>{props.label}</span>;
  }
  return (
    <Link className={className} href={props.href}>
      {props.label}
    </Link>
  );
}
