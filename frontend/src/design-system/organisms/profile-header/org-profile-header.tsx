import type { ReactElement } from "react";
import { AtomAvatar } from "../../atoms/avatar/atom-avatar.tsx";
import { AtomBadge } from "../../atoms/badge/atom-badge.tsx";
import type { BadgeToneRole } from "../../atoms/badge/roles/badge-tone-role.ts";
import { AtomButton } from "../../atoms/button/atom-button.tsx";
import { AtomLink } from "../../atoms/link/atom-link.tsx";
import { AtomText } from "../../atoms/text/atom-text.tsx";
import {
  actions,
  badges,
  card,
  frame,
  identity,
  picture,
  share,
  top,
} from "./org-profile-header.css.ts";

/**
 * The top of a page about one person: a large picture, or the initials
 * without one, the name as the page's only first-level heading, an
 * optional nickname, badges such as offices, links that leave the page,
 * such as writing an e-mail. pictureAction, such as changing the photo,
 * sits below the picture. Above the card, backAction, such as returning
 * to a list, sits at the start and shareAction at the end.
 */
export function OrgProfileHeader(props: {
  name: string;
  nickname?: string;
  pictureUrl?: string;
  badges: readonly { readonly label: string; readonly tone: BadgeToneRole }[];
  links: readonly { readonly label: string; readonly href: string }[];
  pictureAction?: { label: string; onPress: () => void };
  backAction?: { label: string; onPress: () => void };
  shareAction?: { label: string; onPress: () => void };
}): ReactElement {
  return (
    <div className={frame}>
      <div className={top}>
        {props.backAction !== undefined && (
          <AtomButton
            label={props.backAction.label}
            appearance="secondary"
            onPress={props.backAction.onPress}
          />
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
      <div className={card}>
        <div className={picture}>
          <AtomAvatar
            name={props.name}
            pictureUrl={props.pictureUrl}
            size="l"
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
      </div>
    </div>
  );
}
