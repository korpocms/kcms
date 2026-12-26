import type { ReactElement } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import {
  action,
  card,
  detail,
  field,
  glyph,
  label,
  sign,
  title,
  words,
} from "./atom-choice-card.css.ts";

/**
 * A choice made elsewhere, shown as settled: what was chosen, such as
 * "Veranstaltung", above a card with the chosen item's title, a detail
 * line, a sign, and what a press does, such as "Ändern". The whole card
 * is one button that calls onPress.
 */
export function AtomChoiceCard(props: {
  label: string;
  title: string;
  detail: string;
  glyph: IconGlyph;
  actionLabel: string;
  onPress: () => void;
}): ReactElement {
  return (
    <div className={field}>
      <span className={label}>{props.label}</span>
      <button type="button" className={card} onClick={props.onPress}>
        <span className={sign}>
          <svg className={glyph} {...glyphSvgProps(props.glyph)} />
        </span>
        <span className={words}>
          <span className={title}>{props.title}</span>
          <span className={detail}>{props.detail}</span>
        </span>
        <span className={action}>{props.actionLabel}</span>
      </button>
    </div>
  );
}
