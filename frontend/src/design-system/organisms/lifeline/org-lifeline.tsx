import type { ReactElement, ReactNode } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { useSectionLevel } from "../../atoms/panel/panel-context.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  body,
  entry,
  header,
  headerFilter,
  line,
  list,
  filledMarkers,
  meta,
  markers,
  nowBody,
  nowDot,
  nowRail,
  plain,
  rail,
  section,
  titleRow,
} from "./org-lifeline.css.ts";
import type { LifelineToneRole } from "./roles/lifeline-tone-role.ts";

/**
 * One step of a lifeline: when, what, an optional detail, where the step
 * comes from, such as Status or Bierfamilie, and whether it lasts until
 * today. With dateHref the date links to it, such as the page of a
 * semester; noteLabel adds a plain fact next to the title, such as that
 * a Charge was discharged, in noteTone. isStruck crosses the title out,
 * such as for something called off. isFilled fills the marker for emphasis. The glyph is decoration; the title must say what happened.
 */
export type LifelineEntry = {
  readonly id: string;
  readonly date: string;
  readonly title: string;
  readonly dateHref?: string;
  readonly detail?: string;
  readonly source: string;
  readonly glyph: IconGlyph;
  readonly tone: LifelineToneRole;
  readonly isFilled?: boolean;
  readonly currentLabel?: string;
  readonly noteLabel?: string;
  readonly noteTone?: BadgeToneRole;
  readonly isStruck?: boolean;
};

/**
 * A titled card with steps along one vertical line, in the order given,
 * such as the path of a member through the association. With filter, a
 * filter menu at the end of the title row chooses which steps show.
 * The plain appearance drops the card and the title row: the title only
 * names the list for assistive technology, and the page places any
 * filter. With now, a marked row for today sits before the entry at its position,
 * such as between upcoming and past steps. emptyText shows while there
 * are no entries. The notice, such as that some steps failed to load,
 * sits above them.
 */
export function OrgLifeline(props: {
  title: string;
  entries: readonly LifelineEntry[];
  emptyText: string;
  filter?: ReactNode;
  notice?: ReactNode;
  now?: { readonly label: string; readonly position: number };
  appearance?: "card" | "plain";
}): ReactElement {
  const level = useSectionLevel();
  const now = props.now;
  const isPlain = props.appearance === "plain";
  return (
    <section className={isPlain ? plain : section}>
      {!isPlain && (
        <div className={header}>
          <AtomText
            text={props.title}
            font="label"
            element={`h${level}` as const}
          />
          {props.filter !== undefined && (
            <div className={headerFilter}>{props.filter}</div>
          )}
        </div>
      )}
      {props.notice}
      {props.entries.length === 0 ? (
        <AtomText text={props.emptyText} font="body" color="muted" />
      ) : (
        <ol className={list} aria-label={isPlain ? props.title : undefined}>
          {props.entries.map((item, index) => [
            index === now?.position && <NowRow key="now" label={now.label} />,
            <li key={item.id} className={entry}>
              <div className={rail}>
                <div
                  className={
                    item.isFilled === true
                      ? filledMarkers[item.tone]
                      : markers[item.tone]
                  }
                >
                  <AtomIcon
                    glyph={item.glyph}
                    size="s"
                    color={
                      item.isFilled === true ? "inherit" : iconColor(item.tone)
                    }
                  />
                </div>
                <div className={line} />
              </div>
              <div className={body}>
                {item.dateHref === undefined ? (
                  <AtomText
                    text={`${item.date} · ${item.source}`}
                    font="body-small"
                    color="muted"
                  />
                ) : (
                  <div className={meta}>
                    <AtomLink
                      label={item.date}
                      href={item.dateHref}
                      appearance="quiet"
                      trailing={
                        <AtomIcon
                          glyph={glyphs.chevronRight}
                          size="s"
                          color="inherit"
                        />
                      }
                    />
                    <AtomText
                      text={` · ${item.source}`}
                      font="body-small"
                      color="muted"
                    />
                  </div>
                )}
                <div className={titleRow}>
                  <AtomText
                    text={item.title}
                    font="label"
                    isStruck={item.isStruck}
                  />
                  {item.currentLabel !== undefined && (
                    <AtomBadge label={item.currentLabel} tone="success" />
                  )}
                  {item.noteLabel !== undefined && (
                    <AtomBadge label={item.noteLabel} tone={item.noteTone} />
                  )}
                </div>
                {item.detail !== undefined && (
                  <AtomText text={item.detail} font="body" color="muted" />
                )}
              </div>
            </li>,
          ])}
          {now?.position === props.entries.length && (
            <NowRow label={now.label} />
          )}
        </ol>
      )}
    </section>
  );
}

function NowRow(props: { label: string }): ReactElement {
  return (
    <li className={entry}>
      <div className={nowRail}>
        <div className={nowDot} />
        <div className={line} />
      </div>
      <div className={nowBody}>
        <AtomText text={props.label} font="label" color="primary" />
      </div>
    </li>
  );
}

function iconColor(
  tone: LifelineToneRole,
): "primary" | "success" | "danger" | "muted" {
  switch (tone) {
    case "primary":
      return "primary";
    case "success":
      return "success";
    case "danger":
      return "danger";
    case "neutral":
      return "muted";
  }
}
