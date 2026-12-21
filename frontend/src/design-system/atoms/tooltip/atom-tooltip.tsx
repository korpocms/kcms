import type { ReactElement } from "react";
import { Tooltip, TooltipTrigger } from "react-aria-components";
import { tooltip } from "./atom-tooltip.css.ts";

/**
 * A short hint that appears while its trigger is hovered or focused, such
 * as the name of an icon-only button. The trigger must be a button of the
 * design system. The hint describes the trigger for assistive technology;
 * it never replaces the trigger's own label.
 */
export function AtomTooltip(props: {
  text: string;
  children: ReactElement;
}): ReactElement {
  return (
    // React Aria waits 1.5 s by default, too long to help.
    <TooltipTrigger delay={600}>
      {props.children}
      <Tooltip className={tooltip}>{props.text}</Tooltip>
    </TooltipTrigger>
  );
}
