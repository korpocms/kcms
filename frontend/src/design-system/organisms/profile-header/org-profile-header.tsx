import { type ReactElement, useState } from "react";
import { AtomAvatar } from "../../atoms/avatar/atom-avatar.tsx";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { useIsNamedByPanel } from "../../atoms/panel/panel-context.ts";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  badges,
  frame,
  identity,
  large,
  picture,
  share,
  summary,
} from "./org-profile-header.css.ts";

/**
 * The top of a page about one person: a large picture, or the initials
 * without one, the name as the page's only first-level heading, an
 * optional nickname and badges such as offices. With pictureViewer, pressing the picture
 * opens it large, titled with the name: src, such as the whole photo
 * when the picture is a cut of it, or else the picture until src is
 * known; onOpen lets the caller load src only then. pictureAction, such as changing the photo,
 * sits below the picture; shareAction in the card's top end corner.
 * The way back to the list is the back of the page header around it.
 */
export function OrgProfileHeader(props: {
  name: string;
  nickname?: string;
  pictureUrl?: string;
  badges: readonly { readonly label: string; readonly tone: BadgeToneRole }[];
  pictureViewer?: {
    src?: string;
    openLabel: string;
    closeLabel: string;
    onOpen?: () => void;
  };
  pictureAction?: { label: string; onPress: () => void };
  shareAction?: { label: string; onPress: () => void };
}): ReactElement {
  const [isViewing, setViewing] = useState(false);
  // A record panel titled with the name already names the person.
  const isNamedByPanel = useIsNamedByPanel(props.name);
  const viewer = props.pictureViewer;
  return (
    <div className={frame}>
      <div className={summary}>
        <div className={picture}>
          <AtomAvatar
            name={props.name}
            pictureUrl={props.pictureUrl}
            size="l"
            press={
              viewer === undefined
                ? undefined
                : {
                    label: viewer.openLabel,
                    onPress: () => {
                      setViewing(true);
                      viewer.onOpen?.();
                    },
                  }
            }
          />
          {props.pictureAction !== undefined && (
            <AtomButton
              label={props.pictureAction.label}
              appearance="quiet"
              onPress={props.pictureAction.onPress}
            />
          )}
        </div>
        <div className={identity}>
          {!isNamedByPanel && (
            <AtomText text={props.name} font="display" element="h1" />
          )}
          {props.nickname !== undefined && (
            <AtomText
              text={props.nickname}
              font="title"
              color="muted"
              element="p"
            />
          )}
          {props.badges.length > 0 && (
            <div className={badges}>
              {props.badges.map((badge) => (
                <AtomBadge
                  key={badge.label}
                  label={badge.label}
                  tone={badge.tone}
                />
              ))}
            </div>
          )}
        </div>
        {props.shareAction !== undefined && (
          <div className={share}>
            <AtomButton
              label={props.shareAction.label}
              appearance="secondary"
              onPress={props.shareAction.onPress}
            />
          </div>
        )}
      </div>
      {viewer !== undefined && props.pictureUrl !== undefined && (
        <AtomModal
          isOpen={isViewing}
          title={props.name}
          presentation="media"
          onClose={() => setViewing(false)}
          footer={
            <AtomButton
              label={viewer.closeLabel}
              appearance="primary"
              onPress={() => setViewing(false)}
            />
          }
        >
          <div className={large}>
            <AtomImage
              src={viewer.src ?? props.pictureUrl}
              alt={props.name}
              fit="contain"
            />
          </div>
        </AtomModal>
      )}
    </div>
  );
}
