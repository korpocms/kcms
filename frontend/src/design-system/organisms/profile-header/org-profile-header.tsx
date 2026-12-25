import { type ReactElement, useState } from "react";
import { AtomAvatar } from "../../atoms/avatar/atom-avatar.tsx";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomImage } from "../../atoms/image/atom-image.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomModal } from "../../atoms/modal/atom-modal.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  actions,
  badges,
  card,
  frame,
  identity,
  large,
  picture,
  share,
} from "./org-profile-header.css.ts";

/**
 * The top of a page about one person: a large picture, or the initials
 * without one, the name as the page's only first-level heading, an
 * optional nickname, badges such as offices, links that leave the page,
 * such as writing an e-mail. With pictureViewer, pressing the picture
 * opens it large, titled with the name: src, such as the whole photo
 * when the picture is a cut of it, or else the picture until src is
 * known; onOpen lets the caller load src only then. pictureAction, such as changing the photo,
 * sits below the picture; shareAction in the card's top end corner;
 * backAction, such as returning to a list, above the card.
 */
export function OrgProfileHeader(props: {
  name: string;
  nickname?: string;
  pictureUrl?: string;
  badges: readonly { readonly label: string; readonly tone: BadgeToneRole }[];
  links: readonly { readonly label: string; readonly href: string }[];
  pictureViewer?: {
    src?: string;
    openLabel: string;
    closeLabel: string;
    onOpen?: () => void;
  };
  pictureAction?: { label: string; onPress: () => void };
  backAction?: { label: string; onPress: () => void };
  shareAction?: { label: string; onPress: () => void };
}): ReactElement {
  const [isViewing, setViewing] = useState(false);
  const viewer = props.pictureViewer;
  return (
    <div className={frame}>
      {props.backAction !== undefined && (
        <AtomButton
          label={props.backAction.label}
          appearance="secondary"
          onPress={props.backAction.onPress}
        />
      )}
      <div className={card}>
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
          <AtomText text={props.name} font="display" element="h1" />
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
        {props.links.length > 0 && (
          <div className={actions}>
            {props.links.map((link) => (
              <AtomLink
                key={link.href}
                label={link.label}
                href={link.href}
                appearance="button"
              />
            ))}
          </div>
        )}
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
