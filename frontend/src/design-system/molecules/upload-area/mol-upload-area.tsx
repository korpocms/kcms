import {
  type DragEvent,
  type ReactElement,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomUploadButton } from "../../atoms/upload-button/atom-upload-button.tsx";
import type { UploadAcceptRole } from "../../atoms/upload-button/roles/upload-accept-role.ts";
import { glyphs } from "../../icons/glyphs.ts";
import {
  actions,
  bar,
  content,
  dragOnly,
  dragOver,
  progress,
  prompt,
  status,
  upload,
  uploads,
  zone,
} from "./mol-upload-area.css.ts";
import type {
  UploadAreaState,
  UploadAreaUploadState,
} from "./state/upload-area-state.ts";

/**
 * Something the zone is uploading or has uploaded, with how that stands.
 */
export type UploadAreaUpload = {
  readonly id: string;
  readonly name: string;
  readonly status: UploadAreaUploadState;
};

/**
 * A further action next to the upload, such as creating a folder. It is
 * disabled together with the zone.
 */
export type UploadAreaAction = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * Content, such as a list of documents, that takes files: dropped
 * anywhere on it, or chosen with the upload button, several at once.
 * Above the content a line says that files can be dropped, with the hint,
 * such as the largest size; while files are dragged over the zone, it is
 * framed and the line reads dropPrompt. On a touch screen without a
 * pointer that hovers, such as a phone, files cannot be dragged, so the
 * line keeps only the hint. Further actions sit before the
 * upload button, which offers any file or, with accept images, only
 * pictures. Below the content the uploads show how each stands,
 * announced politely to assistive technology. Disabled, the zone takes
 * nothing, its buttons cannot be pressed, and the line says why instead.
 * With isButtonElsewhere, the zone leaves out its buttons, for a page
 * that offers the upload in its header.
 */
export function MolUploadArea(props: {
  uploadLabel: string;
  prompt: string;
  dropPrompt: string;
  hint: string;
  disabledHint: string;
  uploadsLabel: string;
  state: UploadAreaState;
  onAdd: (files: readonly File[]) => void;
  actions?: readonly UploadAreaAction[];
  uploads?: readonly UploadAreaUpload[];
  accept?: UploadAcceptRole;
  isButtonElsewhere?: boolean;
  children: ReactNode;
}): ReactElement {
  // Entering a child of the zone leaves its parent first, so the zone
  // counts the elements the drag is over and stays framed until it has
  // left them all.
  const depth = useRef(0);
  const [isDragOver, setDragOver] = useState(false);
  const enabled = props.state === "enabled";
  const carriesFiles = (event: DragEvent): boolean =>
    event.dataTransfer.types.includes("Files");
  return (
    // A group named by the prompt, so assistive technology tells what the
    // area around the content is for.
    <fieldset
      aria-label={props.prompt}
      className={`${zone} ${isDragOver ? dragOver : ""}`}
      onDragEnter={(event) => {
        if (!enabled || !carriesFiles(event)) {
          return;
        }
        event.preventDefault();
        depth.current += 1;
        setDragOver(true);
      }}
      onDragOver={(event) => {
        if (!carriesFiles(event)) {
          return;
        }
        // Without this, the browser would open a file dropped here.
        event.preventDefault();
        event.dataTransfer.dropEffect = enabled ? "copy" : "none";
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) {
          setDragOver(false);
        }
      }}
      onDrop={(event) => {
        if (!carriesFiles(event)) {
          return;
        }
        event.preventDefault();
        depth.current = 0;
        setDragOver(false);
        const files = [...event.dataTransfer.files];
        if (enabled && files.length > 0) {
          props.onAdd(files);
        }
      }}
    >
      <div className={bar}>
        <div className={prompt}>
          {enabled ? (
            <>
              <div className={dragOnly}>
                <AtomIcon glyph={glyphs.upload} size="s" color="muted" />
                <AtomText
                  text={isDragOver ? props.dropPrompt : props.prompt}
                  font="body-small"
                  color={isDragOver ? "primary" : "muted"}
                />
                <AtomText text="·" font="body-small" color="muted" />
              </div>
              <AtomText text={props.hint} font="body-small" color="muted" />
            </>
          ) : (
            <>
              <AtomIcon glyph={glyphs.lock} size="s" color="muted" />
              <AtomText
                text={props.disabledHint}
                font="body-small"
                color="muted"
              />
            </>
          )}
        </div>
        {props.isButtonElsewhere !== true && (
          <div className={actions}>
            {(props.actions ?? []).map((action) => (
              <AtomButton
                key={action.label}
                label={action.label}
                onPress={action.onPress}
                appearance="secondary"
                state={enabled ? "enabled" : "disabled"}
              />
            ))}
            <AtomUploadButton
              label={props.uploadLabel}
              onSelect={props.onAdd}
              accept={props.accept ?? "any"}
              appearance="primary"
              isMultiple={true}
              state={enabled ? "enabled" : "disabled"}
            />
          </div>
        )}
      </div>
      <div className={content}>{props.children}</div>
      <ul
        className={uploads}
        aria-label={props.uploadsLabel}
        aria-live="polite"
      >
        {(props.uploads ?? []).map((entry) => (
          <li key={entry.id} className={upload}>
            <AtomText text={entry.name} font="body" />
            {uploadStatus(entry)}
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

function uploadStatus(entry: UploadAreaUpload): ReactElement {
  switch (entry.status.kind) {
    case "sending":
      return (
        <progress
          className={progress}
          value={entry.status.fraction}
          max={1}
          aria-label={entry.name}
        />
      );
    case "done":
      return (
        <div className={status}>
          <AtomIcon glyph={glyphs.check} size="s" color="success" />
          <AtomText text={entry.status.text} font="body-small" color="muted" />
        </div>
      );
    case "failed":
      return (
        <div className={status}>
          <AtomIcon glyph={glyphs.alertCircle} size="s" color="danger" />
          <AtomText text={entry.status.text} font="body-small" color="danger" />
        </div>
      );
  }
}
