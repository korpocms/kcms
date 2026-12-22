import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  card,
  detail,
  entry,
  heading,
  markers,
  timeline,
} from "./org-timeline.css.ts";
import type { TimelineToneRole } from "./roles/timeline-tone-role.ts";

export type TimelineEntry = {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly href: string;
  readonly glyph: IconGlyph;
  readonly tone: TimelineToneRole;
  readonly detail?: { readonly glyph: IconGlyph; readonly text: string };
};

/**
 * Dated entries along a line, alternating left and right in the order
 * given. Each entry links onward by its title; its marker glyph is
 * decoration, so the title must say what the entry is.
 */
export function OrgTimeline(props: {
  label: string;
  entries: readonly TimelineEntry[];
}): ReactElement {
  return (
    <ol className={timeline} aria-label={props.label}>
      {props.entries.map((item) => (
        <li key={item.id} className={entry}>
          <div className={markers[item.tone]}>
            <AtomIcon glyph={item.glyph} size="s" color={item.tone} />
          </div>
          <div className={card}>
            <div className={heading}>
              <AtomText text={item.date} font="label" />
              <AtomLink label={item.title} href={item.href} />
            </div>
            {item.detail !== undefined && (
              <div className={detail}>
                <AtomIcon glyph={item.detail.glyph} size="s" color="muted" />
                <AtomText
                  text={item.detail.text}
                  font="body-small"
                  color="muted"
                />
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
