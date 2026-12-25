import type { ReactElement } from "react";
import { Button } from "react-aria-components";
import { avatar, button, sizes } from "./atom-avatar.css.ts";
import type { AvatarSizeRole } from "./roles/avatar-size-role.ts";

/**
 * A round picture of a person, or the initials of name while there is no
 * pictureUrl. It is decoration: the name must be shown next to it. With
 * press and a picture, it is a button that press.label names, such as
 * one that opens the photo large.
 */
export function AtomAvatar(props: {
  name: string;
  pictureUrl?: string;
  size?: AvatarSizeRole;
  press?: { readonly label: string; readonly onPress: () => void };
}): ReactElement {
  const className = `${avatar} ${sizes[props.size ?? "m"]}`;
  if (props.pictureUrl === undefined) {
    return (
      <span className={className} aria-hidden="true">
        {initials(props.name)}
      </span>
    );
  }
  const picture = <img className={className} src={props.pictureUrl} alt="" />;
  return props.press === undefined ? (
    picture
  ) : (
    <Button
      className={`${button} ${className}`}
      aria-label={props.press.label}
      onPress={props.press.onPress}
    >
      {picture}
    </Button>
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}
