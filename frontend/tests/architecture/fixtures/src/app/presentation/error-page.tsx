import type { ReactElement } from "react";
import { AtomChip } from "../../design-system/atoms/chip/atom-chip.tsx";
import { appMessages } from "./messages/app-messages";

// Forbidden: a page without stories that returns no template.
export function ErrorPage(): ReactElement {
  return <AtomChip label={appMessages.welcome} tone="danger" />;
}
