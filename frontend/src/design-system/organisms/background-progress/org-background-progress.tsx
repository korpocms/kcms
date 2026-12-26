import { type ReactElement, useEffect, useState } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomProgressCard } from "../../atoms/progress-card/atom-progress-card.tsx";
import type { ProgressCardState } from "../../atoms/progress-card/state/progress-card-state.ts";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  MolUploadList,
  type UploadListEntry,
} from "../../molecules/upload-list/mol-upload-list.tsx";
import { body, corner } from "./org-background-progress.css.ts";

/**
 * Work that runs in the background, such as uploads, on every page: a
 * small card in the corner with how it stands, and a press on it opens a
 * side panel with each item. While the work runs, the card cannot be
 * closed, so nothing running is hidden; the panel closes only with its ×,
 * and the card shows again. Once done, the card has an × too; when
 * nothing failed and closesAfterSeconds is given, it closes by itself
 * after that time, but not while the pointer or the focus is on it.
 */
export function OrgBackgroundProgress(props: {
  state: ProgressCardState;
  title: string;
  detail: string;
  fraction: number;
  openLabel: string;
  closeLabel: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onClose: () => void;
  closesAfterSeconds?: number;
  panel: {
    readonly title: string;
    readonly description: string;
    readonly listLabel: string;
    readonly entries: readonly UploadListEntry[];
    readonly note?: string;
    readonly link?: { readonly label: string; readonly href: string };
  };
}): ReactElement {
  const [isHeld, setHeld] = useState(false);
  const { state, isOpen, onClose, closesAfterSeconds } = props;
  useEffect(() => {
    if (
      state !== "done" ||
      isOpen ||
      isHeld ||
      closesAfterSeconds === undefined
    ) {
      return;
    }
    const timer = setTimeout(onClose, closesAfterSeconds * 1000);
    return () => clearTimeout(timer);
  }, [state, isOpen, isHeld, closesAfterSeconds, onClose]);
  const panel = props.panel;
  return (
    <>
      {!isOpen && (
        // The pointer or the focus on the card holds it open. A pointer
        // counts only once it moves there, as the card may appear right
        // under it, such as where "Hochladen" was pressed.
        // biome-ignore lint/a11y/noStaticElementInteractions: only pauses the timer; the card's buttons are the controls
        <div
          className={corner}
          onPointerMove={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <AtomProgressCard
            state={state}
            title={props.title}
            detail={props.detail}
            fraction={props.fraction}
            openLabel={props.openLabel}
            onOpen={() => props.onOpenChange(true)}
            close={
              state === "running"
                ? undefined
                : { label: props.closeLabel, onClose }
            }
          />
        </div>
      )}
      <AtomModal
        isOpen={isOpen}
        title={panel.title}
        description={panel.description}
        presentation="side-panel"
        onClose={() => props.onOpenChange(false)}
        actions={
          <AtomButton
            label={props.closeLabel}
            glyph={glyphs.close}
            appearance="quiet"
            onPress={() => props.onOpenChange(false)}
          />
        }
      >
        <div className={body}>
          <MolUploadList label={panel.listLabel} uploads={panel.entries} />
          {panel.note !== undefined && (
            <AtomText text={panel.note} font="body-small" color="muted" />
          )}
          {panel.link !== undefined && (
            <AtomLink label={panel.link.label} href={panel.link.href} />
          )}
        </div>
      </AtomModal>
    </>
  );
}
