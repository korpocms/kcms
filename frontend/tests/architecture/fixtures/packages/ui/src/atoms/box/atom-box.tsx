import type { ComponentProps, ReactElement } from "react";

// Forbidden: props spread all DOM attributes of a div.
export function AtomBox(props: ComponentProps<"div">): ReactElement {
  return <div id={props.id} />;
}
