import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { iconLabel } from "./mol-icon-label.css.ts";

/**
 * A label with an icon before it on one line, such as a name with an icon
 * for the kind of thing it names. With iconLabel the icon says what it shows to
 * assistive technology, such as "Ordner"; without, it is decoration.
 */
export function MolIconLabel(props: {
  glyph: IconGlyph;
  label: string;
  iconLabel?: string;
}): ReactElement {
  return (
    <div className={iconLabel}>
      <AtomIcon
        glyph={props.glyph}
        size="m"
        color="muted"
        label={props.iconLabel}
      />
      <AtomText text={props.label} font="body" />
    </div>
  );
}
