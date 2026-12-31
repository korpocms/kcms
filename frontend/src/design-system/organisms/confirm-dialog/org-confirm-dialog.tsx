import type { ReactElement } from "react";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import type { ButtonState } from "../../atoms/button/state/button-state.ts";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import { cell, fact, factList } from "./org-confirm-dialog.css.ts";
import type { ConfirmDialogToneRole } from "./roles/confirm-dialog-tone-role.ts";

/**
 * Asks before an action. The title asks the question, such as "Delete
 * this member?"; the description names the record and the consequence.
 * facts list what the action will use, each a label and its value, such
 * as the sender and the subject of a message. A fact with href is a link
 * that opens in a new tab, such as to read more before deciding. The tone
 * decides the confirm button's appearance: danger, the default, for
 * destructive actions, primary for others. Cancel has the focus when it opens in
 * either tone, so Enter does no harm. Cancel or Escape call onClose; a
 * press outside does nothing. While the action runs, the confirm button
 * is pending.
 */
export function OrgConfirmDialog(props: {
  isOpen: boolean;
  title: string;
  description: string;
  facts?: readonly { label: string; value: string; href?: string }[];
  confirmLabel: string;
  cancelLabel: string;
  tone?: ConfirmDialogToneRole;
  confirmState?: ButtonState;
  onConfirm: () => void;
  onClose: () => void;
}): ReactElement {
  const facts = props.facts ?? [];
  return (
    <AtomModal
      isOpen={props.isOpen}
      title={props.title}
      description={props.description}
      presentation="alert"
      onClose={props.onClose}
      footer={
        <>
          <AtomButton
            label={props.cancelLabel}
            appearance="secondary"
            onPress={props.onClose}
            autoFocus={true}
          />
          <AtomButton
            label={props.confirmLabel}
            appearance={props.tone ?? "danger"}
            state={props.confirmState ?? "enabled"}
            onPress={props.onConfirm}
          />
        </>
      }
    >
      {facts.length > 0 ? (
        <dl className={factList}>
          {facts.map((entry) => (
            <div key={entry.label} className={fact}>
              <dt className={cell}>
                <AtomText text={entry.label} font="body-small" color="muted" />
              </dt>
              <dd className={cell}>
                {entry.href === undefined ? (
                  <AtomText text={entry.value} font="body-small" />
                ) : (
                  <AtomLink
                    label={entry.value}
                    href={entry.href}
                    opensInNewTab={true}
                  />
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : undefined}
    </AtomModal>
  );
}
