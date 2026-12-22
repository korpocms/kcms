import type { ReactElement } from "react";
import { DirectoryScreen } from "../../features/members/presentation/entry/directory-screen";
import { profileHref } from "./navigation";

/**
 * The people of the association at /app/members, each linking to their
 * profile.
 */
export function DirectoryRoute(): ReactElement {
  return <DirectoryScreen profileHref={profileHref} />;
}
