import { type ReactElement, type ReactNode, useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomMenu } from "../../atoms/menu/atom-menu.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomPanel } from "../../atoms/panel/atom-panel.tsx";
import { InPanelContext } from "../../atoms/panel/panel-context.ts";
import { AtomTooltip } from "../../atoms/tooltip/atom-tooltip.tsx";
import { glyphs } from "../../icons/glyphs.ts";
import {
  OrgTitleLeading,
  type TitleLeading,
} from "../page-header/org-title-leading.tsx";
import { besideTheSideCard, useMediaQuery } from "../../tokens/media.ts";
import { useRecordPanelHost } from "./record-panel-host.ts";

/**
 * A button in the footer of a record panel, such as "Bearbeiten".
 */
export type RecordPanelAction = {
  readonly label: string;
  readonly onPress: () => void;
  readonly state?: ButtonState;
};

/**
 * An action in the menu of a record panel, such as "Duplizieren"; isDanger
 * marks one that destroys, such as "Löschen". disabledReason disables it
 * and says why below its label, such as "Wird noch verwendet". Labels are
 * unique within the menu.
 */
export type RecordPanelMenuAction = {
  readonly label: string;
  readonly onPress: () => void;
  readonly isDanger?: boolean;
  readonly disabledReason?: string;
};

/**
 * The menu of a record panel: its label for assistive technology, such as
 * "Aktionen für Weihnachtskneipe", and its actions.
 */
export type RecordPanelMenu = {
  readonly label: string;
  readonly actions: readonly RecordPanelMenuAction[];
};

/**
 * A record opened from the page, such as a person or a veranstaltung
 * picked in a list: its title, an optional description, the body, and
 * its actions. primaryAction, such as "Bearbeiten", is the main button of
 * the footer, with secondaryActions before it; menu holds the actions
 * that are rarely needed or destroy, such as "Duplizieren" and "Löschen",
 * behind a glyph in the title's row, labelled for assistive technology.
 * expand opens the record's own page, such as a person's profile.
 * leading, such as the date of an event, stands before the title. Labels
 * are unique among the footer's actions.
 *
 * Where the window is wide enough it stands beside the page, which stays
 * in use, so another record can be picked straight away; Escape in it
 * closes it, and the focus returns to where it was. In a narrower window,
 * such as on a phone, it lies over the dimmed page like a side panel. One
 * record panel shows at a time: the one opened last. Another recordKey
 * shows another record, which takes the focus again. Forms that change
 * the record open over it, in a modal, so a press elsewhere never drops
 * what was typed.
 */
export function OrgRecordPanel(props: {
  isOpen: boolean;
  title: string;
  description?: string;
  leading?: TitleLeading;
  recordKey: string;
  closeLabel: string;
  onClose: () => void;
  primaryAction?: RecordPanelAction;
  secondaryActions?: readonly RecordPanelAction[];
  menu?: RecordPanelMenu;
  expand?: { readonly label: string; readonly onExpand: () => void };
  children: ReactNode;
}): ReactElement | null {
  const id = useId();
  const host = useRecordPanelHost();
  const isWide = useMediaQuery(besideTheSideCard);
  const claim = host?.claim;
  const isBesideWanted = host !== null && isWide;
  useEffect(() => {
    if (!props.isOpen || !isBesideWanted || claim === undefined) {
      return;
    }
    return claim(id);
  }, [props.isOpen, isBesideWanted, claim, id]);

  const glyphActions = (
    <>
      {props.menu !== undefined && props.menu.actions.length > 0 && (
        <AtomMenu
          label={props.menu.label}
          groups={menuGroups(props.menu.actions)}
        />
      )}
      {props.expand !== undefined && (
        // The glyphs show their names as hints, as a glyph alone may not
        // say what it does.
        <AtomTooltip text={props.expand.label}>
          <AtomButton
            label={props.expand.label}
            glyph={glyphs.expand}
            appearance="quiet"
            onPress={props.expand.onExpand}
          />
        </AtomTooltip>
      )}
      <AtomTooltip text={props.closeLabel}>
        <AtomButton
          label={props.closeLabel}
          glyph={glyphs.close}
          appearance="quiet"
          onPress={props.onClose}
        />
      </AtomTooltip>
    </>
  );
  const footer = footerOf(props.primaryAction, props.secondaryActions ?? []);
  const leading = props.leading && (
    <OrgTitleLeading leading={props.leading} size="panel" />
  );

  if (!isBesideWanted) {
    return (
      <AtomModal
        isOpen={props.isOpen}
        title={props.title}
        description={props.description}
        leading={leading}
        presentation="side-panel"
        onClose={props.onClose}
        actions={glyphActions}
        footer={footer}
      >
        <InPanelContext.Provider value={props.title}>
          {props.children}
        </InPanelContext.Provider>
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
      key={props.recordKey}
      title={props.title}
      description={props.description}
      leading={leading}
      onClose={props.onClose}
      glyphs={glyphActions}
      footer={footer}
    >
      <InPanelContext.Provider value={props.title}>
        {props.children}
      </InPanelContext.Provider>
    </AtomPanel>,
    host.element,
  );
}

function footerOf(
  primary: RecordPanelAction | undefined,
  secondary: readonly RecordPanelAction[],
): ReactNode {
  if (primary === undefined && secondary.length === 0) {
    return undefined;
  }
  return (
    <>
      {secondary.map((action) => (
        <AtomButton
          key={action.label}
          label={action.label}
          state={action.state}
          appearance="secondary"
          onPress={action.onPress}
        />
      ))}
      {primary !== undefined && (
        <AtomButton
          label={primary.label}
          state={primary.state}
          appearance="primary"
          onPress={primary.onPress}
        />
      )}
    </>
  );
}

// Destroying actions stand apart below a separator, so they are not
// chosen by mistake.
function menuGroups(actions: readonly RecordPanelMenuAction[]) {
  const item = (action: RecordPanelMenuAction) => ({
    id: action.label,
    label: action.label,
    onAction: action.onPress,
    appearance: action.isDanger === true ? ("danger" as const) : undefined,
    isDisabled: action.disabledReason !== undefined,
    description: action.disabledReason,
  });
  return [
    actions.filter((action) => action.isDanger !== true).map(item),
    actions.filter((action) => action.isDanger === true).map(item),
  ].filter((group) => group.length > 0);
}
