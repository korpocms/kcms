import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import type { IconColorRole } from "../../atoms/icon/roles/icon-color-role.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { notice, tones } from "./mol-notice.css.ts";
import type { NoticeToneRole } from "./roles/notice-tone-role.ts";

/**
 * A short message in a box, such as why an action failed. A danger notice
 * is an alert, which assistive technology announces at once when it
 * appears; an info notice is a status, announced when the reader is idle.
 * The icon is decoration; the text says everything.
 */
export function MolNotice(props: {
  text: string;
  tone: NoticeToneRole;
}): ReactElement {
  const tone = TONES[props.tone];
  return (
    <div className={`${notice} ${tones[props.tone]}`} role={tone.role}>
      <AtomIcon glyph={tone.glyph} size="m" color={tone.iconColor} />
      <AtomText text={props.text} font="body" element="p" />
    </div>
  );
}

const TONES: Record<
  NoticeToneRole,
  {
    readonly role: "alert" | "status";
    readonly glyph: IconGlyph;
    readonly iconColor: IconColorRole;
  }
> = {
  info: { role: "status", glyph: glyphs.info, iconColor: "primary" },
  danger: { role: "alert", glyph: glyphs.alertCircle, iconColor: "danger" },
};
