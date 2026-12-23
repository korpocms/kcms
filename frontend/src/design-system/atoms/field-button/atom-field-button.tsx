import type { ReactElement, ReactNode } from "react";
import { glyphSvgProps } from "../../icons/glyph-svg.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { appearances, end, icons, label } from "./atom-field-button.css.ts";
import type { FieldButtonAppearanceRole } from "./roles/field-button-appearance-role.ts";

/**
 * A button that stands for an input field, such as one that opens a
 * search dialog. As a field it shows the glyph at its start and the label
 * in the muted tone of a placeholder; end, such as the hint of a keyboard
 * shortcut, sits at its end. As an icon it shows only the glyph, and the
 * label names it for assistive technology. keyShortcuts tells assistive
 * technology which keys press it, in the syntax of aria-keyshortcuts,
 * such as "Control+K /".
 */
export function AtomFieldButton(props: {
  label: string;
  glyph: IconGlyph;
  onPress: () => void;
  appearance?: FieldButtonAppearanceRole;
  end?: ReactNode;
  keyShortcuts?: string;
}): ReactElement {
  const appearance = props.appearance ?? "field";
  const isField = appearance === "field";
  return (
    <button
      type="button"
      className={appearances[appearance]}
      onClick={props.onPress}
      aria-label={isField ? undefined : props.label}
      aria-keyshortcuts={props.keyShortcuts}
    >
      <svg className={icons[appearance]} {...glyphSvgProps(props.glyph)} />
      {isField && <span className={label}>{props.label}</span>}
      {isField && props.end !== undefined && (
        <span className={end}>{props.end}</span>
      )}
    </button>
  );
}
