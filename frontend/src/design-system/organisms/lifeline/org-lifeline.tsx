import type { ComponentProps, ReactElement } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import { AtomFilterMenu } from "../../atoms/filter-menu/atom-filter-menu.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  body,
  entry,
  header,
  line,
  list,
  markers,
  rail,
  section,
  titleRow,
} from "./org-lifeline.css.ts";
import type { LifelineToneRole } from "./roles/lifeline-tone-role.ts";

/**
 * One step of a lifeline: when, what, an optional detail, where the step
 * comes from, such as Status or Bierfamilie, and whether it lasts until
 * today. With href the title links to it. The glyph is decoration; the
 * title must say what happened.
 */
export type LifelineEntry = {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly href?: string;
  readonly detail?: string;
  readonly source: string;
  readonly glyph: IconGlyph;
  readonly tone: LifelineToneRole;
  readonly currentLabel?: string;
};

/**
 * A titled card with steps along one vertical line, in the order given,
 * such as the path of a member through the association. With filter, a
 * filter menu at the end of the title row chooses which steps show.
 * emptyText shows while there are none.
 */
export function OrgLifeline(props: {
  title: string;
  entries: readonly LifelineEntry[];
  emptyText: string;
  filter?: ComponentProps<typeof AtomFilterMenu>;
}): ReactElement {
  return (
    <section className={section}>
      <div className={header}>
        <AtomText text={props.title} font="label" element="h2" />
        {props.filter !== undefined && <AtomFilterMenu {...props.filter} />}
      </div>
      {props.entries.length === 0 ? (
        <AtomText text={props.emptyText} font="body" color="muted" />
      ) : (
        <ol className={list}>
          {props.entries.map((item) => (
            <li key={item.id} className={entry}>
              <div className={rail}>
                <div className={markers[item.tone]}>
                  <AtomIcon
                    glyph={item.glyph}
                    size="s"
                    color={iconColor(item.tone)}
                  />
                </div>
                <div className={line} />
              </div>
              <div className={body}>
                <AtomText
                  text={`${item.date} · ${item.source}`}
                  font="body-small"
                  color="muted"
                />
                <div className={titleRow}>
                  {item.href === undefined ? (
                    <AtomText text={item.title} font="label" />
                  ) : (
                    <AtomLink label={item.title} href={item.href} />
                  )}
                  {item.currentLabel !== undefined && (
                    <AtomBadge label={item.currentLabel} tone="success" />
                  )}
                </div>
                {item.detail !== undefined && (
                  <AtomText text={item.detail} font="body" color="muted" />
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function iconColor(tone: LifelineToneRole): "primary" | "success" | "muted" {
  switch (tone) {
    case "primary":
      return "primary";
    case "success":
      return "success";
    case "neutral":
      return "muted";
  }
}
