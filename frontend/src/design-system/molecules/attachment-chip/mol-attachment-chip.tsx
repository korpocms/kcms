import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { chip, name, size } from "./mol-attachment-chip.css.ts";

/**
 * A chosen file in a compact frame: its name, its size in muted text, and
 * a button that removes it. A long name ends with an ellipsis and shows in
 * full on hover. removeLabel names the button for assistive technology,
 * such as "Remove programme.pdf". Without onRemove, the file cannot be
 * removed, such as while it is being sent.
 */
export function MolAttachmentChip(props: {
  name: string;
  size: string;
  removeLabel: string;
  onRemove?: () => void;
}): ReactElement {
  return (
    <div className={chip}>
      <div className={name} title={props.name}>
        <AtomText text={props.name} font="body-small" />
      </div>
      <div className={size}>
        <AtomText text={props.size} font="body-small" color="muted" />
      </div>
      <AtomButton
        label={props.removeLabel}
        glyph={glyphs.close}
        appearance="quiet"
        state={props.onRemove === undefined ? "disabled" : "enabled"}
        onPress={props.onRemove}
      />
    </div>
  );
}
