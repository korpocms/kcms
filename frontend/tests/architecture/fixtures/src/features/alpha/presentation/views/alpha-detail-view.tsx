import type { ReactElement } from "react";
import { AtomChip } from "../../../../design-system/atoms/chip/atom-chip.tsx";
import { TemplatePage } from "../../../../design-system/templates/page/template-page.tsx";
import { alphaMessages } from "../messages/alpha-messages";

export type AlphaDetailState =
  | { readonly kind: "missing" }
  | { readonly kind: "found"; readonly name: string };

// Forbidden: rendered by an entry screen, but returns a template in only
// one of its cases.
export function AlphaDetailView(props: {
  state: AlphaDetailState;
}): ReactElement {
  switch (props.state.kind) {
    case "missing":
      return <AtomChip label={alphaMessages.title} tone="neutral" />;
    case "found":
      return (
        <TemplatePage
          content={<AtomChip label={props.state.name} tone="neutral" />}
        />
      );
  }
}
