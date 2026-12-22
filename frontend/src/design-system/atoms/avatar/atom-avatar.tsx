import type { ReactElement } from "react";
import { avatar, sizes } from "./atom-avatar.css.ts";
import type { AvatarSizeRole } from "./roles/avatar-size-role.ts";

/**
 * A round picture of a person, or the initials of name while there is no
 * pictureUrl. It is decoration: the name must be shown next to it.
 */
export function AtomAvatar(props: {
  name: string;
  pictureUrl?: string;
  size?: AvatarSizeRole;
}): ReactElement {
  const className = `${avatar} ${sizes[props.size ?? "m"]}`;
  return props.pictureUrl === undefined ? (
    <span className={className} aria-hidden="true">
      {initials(props.name)}
    </span>
  ) : (
    <img className={className} src={props.pictureUrl} alt="" />
  );
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words.at(-1)?.[0] ?? "") : "";
  return `${first}${last}`.toUpperCase();
}
