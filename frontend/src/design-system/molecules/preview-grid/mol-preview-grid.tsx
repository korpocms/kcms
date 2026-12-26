import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { grid, remove, tile } from "./mol-preview-grid.css.ts";

/** A picture chosen but not sent yet: its ID, address, and name. */
export type PreviewGridItem = {
  readonly id: string;
  readonly src: string;
  readonly name: string;
};

/**
 * Pictures chosen to send, such as photos before an upload, as small
 * square tiles named by label, each with an × that removes it;
 * removeLabel names that button for a picture, such as "IMG_2041.jpg
 * entfernen".
 */
export function MolPreviewGrid(props: {
  label: string;
  items: readonly PreviewGridItem[];
  removeLabel: (name: string) => string;
  onRemove: (id: string) => void;
}): ReactElement {
  return (
    <ul className={grid} aria-label={props.label}>
      {props.items.map((item) => (
        <li key={item.id} className={tile}>
          <AtomImage src={item.src} alt={item.name} />
          <div className={remove}>
            <AtomButton
              label={props.removeLabel(item.name)}
              glyph={glyphs.close}
              appearance="secondary"
              onPress={() => props.onRemove(item.id)}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
