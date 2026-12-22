import type { ReactElement } from "react";
import { DirectoryScreen } from "../../features/members/presentation/entry/directory-screen";
import { useCurrentChargen } from "../../features/semesters/presentation/entry/use-current-chargen";
import { profileHref } from "./navigation";

/**
 * The people of the association at /app/people, each linking to their
 * profile, with the Chargen Semesters knows for the current semester.
 */
export function DirectoryRoute(): ReactElement {
  return (
    <DirectoryScreen profileHref={profileHref} chargen={useCurrentChargen()} />
  );
}
