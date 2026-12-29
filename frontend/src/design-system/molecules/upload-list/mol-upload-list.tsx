import type { ReactElement } from "react";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { glyphs } from "../../icons/glyphs.ts";
import { progress, status, upload, uploads } from "./mol-upload-list.css.ts";
import type { UploadListEntryState } from "./state/upload-list-state.ts";

/** An upload, with how it stands. */
export type UploadListEntry = {
  readonly id: string;
  readonly name: string;
  readonly status: UploadListEntryState;
};

/**
 * The uploads of a place, such as an album, each with how it stands:
 * a short text while it waits for its turn, a progress bar while it is
 * sent, then a short text that it is done or why it failed. Changes are announced politely to assistive technology,
 * so the list stays in place even while it is empty.
 */
export function MolUploadList(props: {
  label: string;
  uploads: readonly UploadListEntry[];
}): ReactElement {
  return (
    <ul className={uploads} aria-label={props.label} aria-live="polite">
      {props.uploads.map((entry) => {
        const words = inWords(entry.status);
        return (
          <li key={entry.id} className={upload}>
            <AtomText text={entry.name} font="body" />
            {words === null ? (
              <progress
                className={progress}
                value={
                  entry.status.kind === "sending" ? entry.status.fraction : 0
                }
                max={1}
                aria-label={entry.name}
              />
            ) : (
              <div className={status}>
                <AtomIcon glyph={words.glyph} size="s" color={words.color} />
                <AtomText
                  text={words.text}
                  font="body-small"
                  color={words.color === "danger" ? "danger" : "muted"}
                />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** How an upload stands in words, or null while it is sent. */
function inWords(state: UploadListEntryState): {
  readonly glyph: IconGlyph;
  readonly color: "muted" | "success" | "danger";
  readonly text: string;
} | null {
  switch (state.kind) {
    case "waiting":
      return { glyph: glyphs.clock, color: "muted", text: state.text };
    case "sending":
      return null;
    case "done":
      return { glyph: glyphs.check, color: "success", text: state.text };
    case "failed":
      return { glyph: glyphs.alertCircle, color: "danger", text: state.text };
  }
}
