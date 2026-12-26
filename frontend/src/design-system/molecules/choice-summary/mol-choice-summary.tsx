import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { card, field, sign, words } from "./mol-choice-summary.css.ts";

/**
 * A choice made elsewhere, shown as settled: what was chosen, such as
 * "Veranstaltung", the chosen item's title with a detail line and a sign,
 * and a button that changes it, such as "Ändern".
 */
export function MolChoiceSummary(props: {
  label: string;
  title: string;
  detail: string;
  glyph: IconGlyph;
  change: { readonly label: string; readonly onPress: () => void };
}): ReactElement {
  return (
    <div className={field}>
      <AtomText text={props.label} font="label" />
      <div className={card}>
        <div className={sign}>
          <AtomIcon glyph={props.glyph} color="primary" />
        </div>
        <div className={words}>
          <AtomText text={props.title} font="body" />
          <AtomText text={props.detail} font="body-small" color="muted" />
        </div>
        <AtomButton
          label={props.change.label}
          appearance="quiet"
          onPress={props.change.onPress}
        />
      </div>
    </div>
  );
}
