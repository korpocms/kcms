import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { emptyState } from "./org-empty-state.css.ts";

/**
 * What a place shows while it has no content yet: an icon, a title, a
 * message that explains why it is empty, and optionally the action that
 * fills it, as a primary button. The icon is decoration; the title says
 * what it means.
 */
export function OrgEmptyState(props: {
  glyph: IconGlyph;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}): ReactElement {
  return (
    <div className={emptyState}>
      <AtomIcon glyph={props.glyph} size="l" color="muted" />
      <MolTitleMessage title={props.title} message={props.message} />
      {props.action !== undefined && (
        <AtomButton
          label={props.action.label}
          onPress={props.action.onPress}
          appearance="primary"
        />
      )}
    </div>
  );
}
