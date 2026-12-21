import type { ReactElement } from "react";
import { AtomChip } from "../../../../design-system/atoms/chip/atom-chip.tsx";
import { TemplatePage } from "../../../../design-system/templates/page/template-page.tsx";

type AlphaBranchingState = {
  readonly name: string;
  readonly nickname?: string;
  readonly kind: "short" | "long";
};

// Forbidden: a component without a return type that branches with if,
// ?:, &&, ||, ??, ??=, and a switch with a default clause.
export function AlphaBranchingView(props: { state: AlphaBranchingState }) {
  let label = props.state.nickname;
  label ??= props.state.name;
  if (props.state.kind === "short") {
    return <TemplatePage content={label} />;
  }
  switch (props.state.kind) {
    case "long":
      return <TemplatePage content={label} />;
    default:
      return (
        <TemplatePage
          content={
            props.state.nickname !== undefined &&
            (props.state.nickname || props.state.name) ? (
              <AtomChip label={props.state.nickname ?? props.state.name} tone="neutral" />
            ) : null
          }
        />
      );
  }
}

// Forbidden: a local component without a return type.
const AlphaBadge = (props: { name: string }) => (
  <AtomChip label={props.name} tone="neutral" />
);

// Allowed: iterating with map in a component with a return type.
export function AlphaBranchingList(props: {
  names: readonly string[];
}): ReactElement {
  return (
    <TemplatePage
      content={props.names.map((name) => (
        <AlphaBadge key={name} name={name} />
      ))}
    />
  );
}
