import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomIcon } from "../../atoms/icon/atom-icon.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import type { IconGlyph } from "../../icons/icon-glyph.ts";
import { MolTitleMessage } from "../../molecules/title-message/mol-title-message.tsx";
import { emptyState } from "./org-empty-state.css.ts";

/**
 * What a place shows while it has no content yet: an icon, a title, a
 * message that explains why it is empty, and optionally the action that
 * fills it, as a primary button, or a link onward. The icon is decoration; the title says
 * what it means.
 */
export function OrgEmptyState(props: {
  glyph: IconGlyph;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
  link?: { label: string; href: string };
}): ReactElement {
  return (
    <div className={emptyState}>
      <AtomIcon glyph={props.glyph} size="l" color="muted" />
      <MolTitleMessage title={props.title} message={props.message} isCentered />
      {props.action !== undefined && (
        <AtomButton
          label={props.action.label}
          onPress={props.action.onPress}
          appearance="primary"
        />
      )}
      {props.link !== undefined && (
        <AtomLink label={props.link.label} href={props.link.href} />
      )}
    </div>
  );
}
