// Allowed: a view that renders only components of the design system,
// branches with an exhaustive switch, declares its return type, takes its
// texts from messages, passes roles as literals, and returns a template
// in every case.
import type { ReactElement } from "react";
import { AtomChip } from "../../../../design-system/atoms/chip/atom-chip.tsx";
import { TemplatePage } from "../../../../design-system/templates/page/template-page.tsx";
import { alphaMessages } from "../messages/alpha-messages";

export type AlphaMembersState =
  | { readonly kind: "empty" }
  | { readonly kind: "loaded"; readonly names: readonly string[] };

export function AlphaMembersView(props: {
  state: AlphaMembersState;
}): ReactElement {
  switch (props.state.kind) {
    case "empty":
      return (
        <TemplatePage
          content={<AtomChip label={alphaMessages.title} tone="neutral" />}
        />
      );
    case "loaded":
      return (
        <TemplatePage
          content={
            <>
              {props.state.names.map((name) => (
                <AtomChip key={name} label={name} tone="danger" />
              ))}
              –
            </>
          }
        />
      );
  }
}
