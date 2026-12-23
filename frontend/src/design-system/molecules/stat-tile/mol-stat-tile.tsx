import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { status, tile } from "./mol-stat-tile.css.ts";
import type { StatTileStatusRole } from "./roles/stat-tile-status-role.ts";

/**
 * A headline figure of a dashboard: its name, label, the figure, value,
 * already formatted, such as "182 ms", and, below it, what it is compared
 * with, comparison, such as "Budget 300 ms". With a status, statusLabel
 * says the judgement in words, such as "Im Budget", after a check mark
 * when it passed and a warning mark when it failed, so the judgement
 * never rests on colour alone; none shows the words alone.
 */
export function MolStatTile(props: {
  label: string;
  value: string;
  comparison?: string;
  status?: StatTileStatusRole;
  statusLabel?: string;
}): ReactElement {
  return (
    <div className={tile}>
      <AtomText text={props.label} font="label" color="muted" />
      <AtomText text={props.value} font="heading" />
      {props.comparison !== undefined && (
        <AtomText text={props.comparison} font="body-small" color="muted" />
      )}
      {props.status !== undefined && props.statusLabel !== undefined && (
        <div className={status}>
          {props.status === "passed" && (
            <AtomIcon glyph={glyphs.check} size="s" color="success" />
          )}
          {props.status === "failed" && (
            <AtomIcon glyph={glyphs.alertCircle} size="s" color="danger" />
          )}
          <AtomText
            text={props.statusLabel}
            font="body-small"
            color={props.status === "none" ? "muted" : "default"}
          />
        </div>
      )}
    </div>
  );
}
