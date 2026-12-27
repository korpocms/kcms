import {
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomPanel } from "../../atoms/panel/atom-panel.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import { besideTheSideCard, useMediaQuery } from "../../tokens/media.ts";
import { useRecordPanelHost } from "./record-panel-host.ts";

/**
 * How a record panel grows to the size of the page: in place, where the
 * record takes the page's place until it is made small again, or by
 * opening a page of its own, such as a person's profile.
 */
export type RecordPanelExpansion =
  | {
      readonly kind: "in-place";
      readonly expandLabel: string;
      readonly shrinkLabel: string;
    }
  | {
      readonly kind: "page";
      readonly expandLabel: string;
      readonly onExpand: () => void;
    };

/**
 * A record opened from the page, such as a person or a veranstaltung
 * picked in a list: its title, an optional description, glyph actions at
 * the end of the title's row before the close glyph, the body, and a
 * footer with its actions. Where the window is wide enough it stands
 * beside the page, which stays in use, so another record can be picked
 * straight away; Escape in it closes it, and the focus returns to where
 * it was. In a narrower window, such as on a phone, it lies over the
 * dimmed page like a side panel. With expansion it offers to grow to the
 * size of the page. One record panel shows at a time: the one opened
 * last. recordKey names the record, so another record with the same title
 * takes the focus again. Forms that change the record open over it, in a
 * modal, so a press elsewhere never drops what was typed.
 */
export function OrgRecordPanel(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  recordKey?: string;
  closeLabel: string;
  onClose: () => void;
  actions?: ReactNode;
  footer?: ReactNode;
  expansion?: RecordPanelExpansion;
  children: ReactNode;
}): ReactElement | null {
  const id = useId();
  const host = useRecordPanelHost();
  const isWide = useMediaQuery(besideTheSideCard);
  const [isExpanded, setExpanded] = useState(false);
  const claim = host?.claim;
  const setHostExpanded = host?.setExpanded;
  const isBesideWanted = host !== null && isWide;
  useEffect(() => {
    if (!props.isOpen || !isBesideWanted || claim === undefined) {
      return;
    }
    return claim(id);
  }, [props.isOpen, isBesideWanted, claim, id]);
  useEffect(() => {
    if (!props.isOpen) {
      setExpanded(false);
    }
  }, [props.isOpen]);
  useEffect(() => {
    setHostExpanded?.(id, props.isOpen && isExpanded);
  }, [props.isOpen, isExpanded, setHostExpanded, id]);

  const expansion = props.expansion;
  const expandButton =
    expansion === undefined ? null : expansion.kind === "page" ? (
      <AtomButton
        label={expansion.expandLabel}
        glyph={glyphs.expand}
        appearance="quiet"
        onPress={expansion.onExpand}
      />
    ) : isBesideWanted ? (
      <AtomButton
        label={isExpanded ? expansion.shrinkLabel : expansion.expandLabel}
        glyph={isExpanded ? glyphs.shrink : glyphs.expand}
        appearance="quiet"
        onPress={() => setExpanded(!isExpanded)}
      />
    ) : null;
  const glyphActions = (
    <>
      {props.actions}
      {expandButton}
      <AtomButton
        label={props.closeLabel}
        glyph={glyphs.close}
        appearance="quiet"
        onPress={props.onClose}
      />
    </>
  );

  if (!isBesideWanted) {
    return (
      <AtomModal
        isOpen={props.isOpen}
        title={props.title}
        description={props.description}
        presentation="side-panel"
        onClose={props.onClose}
        actions={glyphActions}
        footer={props.footer}
      >
        {props.children}
      </AtomModal>
    );
  }
  // The frame sets its slot after its first render; until then, and while
  // another panel owns the slot, this one waits instead of showing as a
  // modal for a moment.
  if (!props.isOpen || host.element === null || host.owner !== id) {
    return null;
  }
  return createPortal(
    <AtomPanel
      key={props.recordKey ?? props.title}
      title={props.title}
      description={props.description}
      isExpanded={isExpanded}
      onClose={props.onClose}
      glyphs={glyphActions}
      footer={props.footer}
    >
      {props.children}
    </AtomPanel>,
    host.element,
  );
}
