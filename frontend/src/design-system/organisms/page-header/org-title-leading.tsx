import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { dateBlock, glyphTile, sizes } from "./org-title-leading.css.ts";
import type { TitleLeadingSizeRole } from "./roles/title-leading-size-role.ts";

/**
 * What stands before a title: the date of something dated, such as an
 * event, as day and short month ("16", "Jan."), or the glyph of a kind of
 * thing, such as a folder.
 */
export type TitleLeading =
  | { readonly kind: "date"; readonly day: string; readonly month: string }
  | { readonly kind: "glyph"; readonly glyph: IconGlyph };

/**
 * The visual before a title, as decoration: the title and the text
 * around it must already say what it shows. A date is a block in the
 * primary colour with the day large above the month; a glyph sits on a
 * tinted tile.
 */
export function OrgTitleLeading(props: {
  leading: TitleLeading;
  size: TitleLeadingSizeRole;
}): ReactElement {
  const leading = props.leading;
  switch (leading.kind) {
    case "date":
      return (
        <div className={`${dateBlock} ${sizes[props.size]}`} aria-hidden={true}>
          <AtomText
            text={leading.day}
            font={dayFont(props.size)}
            color="inherit"
          />
          <AtomText text={leading.month} font="eyebrow" color="inherit" />
        </div>
      );
    case "glyph":
      return (
        <div className={`${glyphTile} ${sizes[props.size]}`} aria-hidden={true}>
          <AtomIcon
            glyph={leading.glyph}
            size={glyphSize(props.size)}
            color="inherit"
          />
        </div>
      );
  }
}

function dayFont(size: TitleLeadingSizeRole): "heading" | "title" {
  switch (size) {
    case "page":
      return "heading";
    case "panel":
      return "title";
  }
}

function glyphSize(size: TitleLeadingSizeRole): "l" | "m" {
  switch (size) {
    case "page":
      return "l";
    case "panel":
      return "m";
  }
}
