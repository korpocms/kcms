import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { OrgDescriptionList } from "../description-list/org-description-list.tsx";
import {
  badges,
  details as detailsPanel,
  frame,
  picture,
  stage,
  toolbar,
} from "./org-image-viewer.css.ts";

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
 * What is known about a picture, shown beside it on request: its title,
 * such as "Infos zum Foto", which names the button that shows and hides
 * it too, and terms with their values, such as the event and who
 * uploaded the picture.
 */
export type ImageViewerDetails = {
  readonly title: string;
  readonly rows: readonly { readonly label: string; readonly value: string }[];
};

/**
 * One picture looked at on its own, nearly as large as the screen: its
 * title, such as "Foto 3 von 24", an optional description, the picture
 * whole and its badges. Glyph buttons beside the title, each named by a
 * hint, step to the previous and the next picture, as the arrow keys and
 * a swipe on a touch screen do, download it, and close the viewer, as
 * Escape and a press outside do. A missing step, such as before the
 * first picture, is disabled. With details, an info button shows
 * what is known about the picture beside it, or below it on a phone;
 * hidden at first, the details stay shown or hidden while the user steps
 * through the pictures.
 */
export function OrgImageViewer(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  details?: ImageViewerDetails;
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
  const [showsDetails, setShowsDetails] = useState(false);
  const details = props.details;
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
      actions={
        <div className={toolbar}>
          <Tool label={previous.label}>
            <AtomButton
              label={previous.label}
              glyph={glyphs.chevronLeft}
              appearance="quiet"
              state={hasPrevious ? "enabled" : "disabled"}
              onPress={previous.onPress}
            />
          </Tool>
          <Tool label={next.label}>
            <AtomButton
              label={next.label}
              glyph={glyphs.chevronRight}
              appearance="quiet"
              state={hasNext ? "enabled" : "disabled"}
              onPress={next.onPress}
            />
          </Tool>
          <Tool label={props.download.label}>
            <AtomLink
              label={props.download.label}
              href={props.download.href}
              glyph={glyphs.download}
              appearance="glyph"
            />
          </Tool>
          {details !== undefined && (
            <Tool label={details.title}>
              <AtomButton
                label={details.title}
                glyph={glyphs.info}
                appearance="quiet"
                isSelected={showsDetails}
                onPress={() => setShowsDetails(!showsDetails)}
              />
            </Tool>
          )}
          <Tool label={props.closeLabel}>
            <AtomButton
              label={props.closeLabel}
              glyph={glyphs.close}
              appearance="quiet"
              onPress={props.onClose}
            />
          </Tool>
        </div>
      }
    >
      <div className={stage}>
        {/* A swipe sideways steps to the neighbouring picture; the buttons
            above do the same for every other pointer and the keyboard. */}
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
          <div className={frame}>
            <AtomImage src={props.src} alt={props.alt} fit="contain" />
            {props.badges !== undefined && props.badges.length > 0 && (
              <div className={badges}>
                {props.badges.map((item) => (
                  <AtomBadge
                    key={item.label}
                    label={item.label}
                    glyph={item.glyph}
                    tone={item.tone}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        {details !== undefined && showsDetails && (
          <div className={detailsPanel}>
            <AtomText text={details.title} font="title" element="h2" />
            <OrgDescriptionList
              rows={details.rows.map((row) => ({
                label: row.label,
                value: <AtomText text={row.value} font="body" />,
              }))}
            />
          </div>
        )}
      </div>
    </AtomModal>
  );
}

// A glyph button with its name as a hint, as the glyph alone may not say
// what it does.
function Tool(props: { label: string; children: ReactElement }): ReactNode {
  return <AtomTooltip text={props.label}>{props.children}</AtomTooltip>;
}
