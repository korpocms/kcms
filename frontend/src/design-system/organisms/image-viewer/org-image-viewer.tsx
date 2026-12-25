import { type ReactElement, useEffect, useRef } from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { actions, picture, spacer } from "./org-image-viewer.css.ts";

/** How far a finger must move sideways, in CSS pixels, to count as a swipe. */
const SWIPE = 60;

/**
 * A step to a neighbouring picture: the label of its button, such as
 * "Vorheriges Foto", and what pressing it does.
 */
export type ImageViewerStep = {
  readonly label: string;
  readonly onPress: () => void;
};

/**
 * One picture looked at on its own, nearly as large as the screen: its
 * title, such as "Foto 3 von 24", a description with what is known about
 * it, the picture whole, its badges, steps to the previous and the
 * next picture, which the arrow keys and a swipe on a touch screen take
 * too, a link to download it, and
 * a button that closes the viewer, as Escape and a press outside do. A
 * missing step, such as before the first picture, is disabled.
 */
export function OrgImageViewer(props: {
  isOpen: boolean;
  title: string;
  description: string;
  src: string;
  alt: string;
  badges?: readonly {
    readonly label: string;
    readonly glyph: IconGlyph;
    readonly tone: BadgeToneRole;
  }[];
  previous: ImageViewerStep;
  next: ImageViewerStep;
  hasPrevious: boolean;
  hasNext: boolean;
  download: { readonly label: string; readonly href: string };
  closeLabel: string;
  onClose: () => void;
}): ReactElement {
  const { isOpen, hasPrevious, hasNext, previous, next } = props;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const step = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" && hasPrevious) {
        previous.onPress();
      } else if (event.key === "ArrowRight" && hasNext) {
        next.onPress();
      }
    };
    window.addEventListener("keydown", step);
    return () => window.removeEventListener("keydown", step);
  }, [isOpen, hasPrevious, hasNext, previous, next]);
  return (
    <AtomModal
      isOpen={props.isOpen}
      title={props.title}
      description={props.description}
      presentation="media"
      onClose={props.onClose}
      footer={
        <div className={actions}>
          {props.badges?.map((item) => (
            <AtomBadge
              key={item.label}
              label={item.label}
              glyph={item.glyph}
              tone={item.tone}
            />
          ))}
          <div className={spacer} />
          <AtomButton
            label={previous.label}
            glyph={glyphs.chevronLeft}
            appearance="secondary"
            state={hasPrevious ? "enabled" : "disabled"}
            onPress={previous.onPress}
          />
          <AtomButton
            label={next.label}
            glyph={glyphs.chevronRight}
            appearance="secondary"
            state={hasNext ? "enabled" : "disabled"}
            onPress={next.onPress}
          />
          <AtomLink
            label={props.download.label}
            href={props.download.href}
            glyph={glyphs.download}
            appearance="button"
          />
          <AtomButton
            label={props.closeLabel}
            appearance="primary"
            onPress={props.onClose}
          />
        </div>
      }
    >
      {/* A swipe sideways steps to the neighbouring picture; the buttons
          below do the same for every other pointer and the keyboard. */}
      <div
        className={picture}
        onPointerDown={(event) => {
          swipe.current =
            event.pointerType === "touch"
              ? { x: event.clientX, y: event.clientY }
              : null;
        }}
        onPointerUp={(event) => {
          const start = swipe.current;
          swipe.current = null;
          if (start === null) {
            return;
          }
          const dx = event.clientX - start.x;
          if (
            Math.abs(dx) < SWIPE ||
            Math.abs(dx) < Math.abs(event.clientY - start.y)
          ) {
            return;
          }
          if (dx > 0 && hasPrevious) {
            previous.onPress();
          } else if (dx < 0 && hasNext) {
            next.onPress();
          }
        }}
      >
        <AtomImage src={props.src} alt={props.alt} fit="contain" />
      </div>
    </AtomModal>
  );
}
