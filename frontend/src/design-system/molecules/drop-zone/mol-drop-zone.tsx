import { type ReactElement, useEffect, useRef, useState } from "react";
import { AtomFileButton } from "../../atoms/file-button/atom-file-button.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  content,
  disabled,
  dragOver,
  dropText,
  limit,
  zone,
} from "./mol-drop-zone.css.ts";

/**
 * An area that takes files dragged onto it, with a link-styled button
 * that opens the file picker for several files: "text pickLabel · limit",
 * such as "Drag files here or choose · at most 10 files". While files are
 * dragged over it, the whole area is highlighted and shows dropText, such
 * as "Release to add". Dropped and picked files both go to onFiles; accept
 * restricts only the picker, so the caller checks dropped files. A
 * disabled drop zone takes no files. Only the picker button is focusable.
 */
export function MolDropZone(props: {
  text: string;
  pickLabel: string;
  dropText: string;
  limit?: string;
  accept?: string;
  isDisabled?: boolean;
  onFiles: (files: readonly File[]) => void;
}): ReactElement {
  const isDisabled = props.isDisabled === true;
  const [isDragOver, setDragOver] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);
  const onFiles = useRef(props.onFiles);
  onFiles.current = props.onFiles;

  // Native listeners: the zone is no control, so it takes no event props.
  useEffect(() => {
    const element = zoneRef.current;
    if (element === null || isDisabled) {
      return;
    }
    // Entering a child fires dragleave on the parent first; counting the
    // entered elements keeps the highlight from flickering.
    let depth = 0;
    const carriesFiles = (event: DragEvent): boolean =>
      event.dataTransfer?.types.includes("Files") === true;
    const enter = (event: DragEvent): void => {
      if (carriesFiles(event)) {
        event.preventDefault();
        depth += 1;
        setDragOver(true);
      }
    };
    const over = (event: DragEvent): void => {
      if (carriesFiles(event) && event.dataTransfer !== null) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }
    };
    const leave = (): void => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        setDragOver(false);
      }
    };
    const drop = (event: DragEvent): void => {
      if (!carriesFiles(event) || event.dataTransfer === null) {
        return;
      }
      event.preventDefault();
      depth = 0;
      setDragOver(false);
      const files = [...event.dataTransfer.files];
      if (files.length > 0) {
        onFiles.current(files);
      }
    };
    element.addEventListener("dragenter", enter);
    element.addEventListener("dragover", over);
    element.addEventListener("dragleave", leave);
    element.addEventListener("drop", drop);
    return () => {
      element.removeEventListener("dragenter", enter);
      element.removeEventListener("dragover", over);
      element.removeEventListener("dragleave", leave);
      element.removeEventListener("drop", drop);
      setDragOver(false);
    };
  }, [isDisabled]);

  return (
    <div
      ref={zoneRef}
      className={`${zone} ${isDragOver ? dragOver : ""} ${isDisabled ? disabled : ""}`}
    >
      <div className={content} aria-hidden={isDragOver ? true : undefined}>
        <AtomText text={props.text} font="body-small" color="muted" />{" "}
        <AtomFileButton
          label={props.pickLabel}
          appearance="inline"
          accept={props.accept}
          isDisabled={isDisabled}
          multiple={true}
          onSelectFiles={props.onFiles}
        />
        {props.limit !== undefined && (
          <div className={limit}>
            <AtomText text={props.limit} font="body-small" color="muted" />
          </div>
        )}
      </div>
      {isDragOver && (
        <div className={dropText}>
          <AtomText text={props.dropText} font="body-small" />
        </div>
      )}
    </div>
  );
}
