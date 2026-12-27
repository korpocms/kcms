import type { ReactElement } from "react";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { brand, mark, names } from "./mol-brand.css.ts";

/**
 * The name of an association or app, linking to href, beside a square
 * mark with its first letter, and an optional muted detail below the
 * name, such as the product's name, left out where it repeats the name.
 * A long name ends in an ellipsis.
 */
export function MolBrand(props: {
  name: string;
  href: string;
  detail?: string;
}): ReactElement {
  return (
    <div className={brand}>
      {/* The name beside it already says what the letter stands for. */}
      <div className={mark} aria-hidden="true">
        {initial(props.name)}
      </div>
      <div className={names}>
        <AtomLink label={props.name} href={props.href} appearance="brand" />
        {props.detail !== undefined && props.detail !== props.name && (
          <AtomText text={props.detail} font="body-small" color="muted" />
        )}
      </div>
    </div>
  );
}

// Array.from splits by code point, so a name starting with an emoji or
// a letter outside the basic plane keeps it whole.
function initial(name: string): string {
  return (Array.from(name.trim())[0] ?? "").toLocaleUpperCase();
}
