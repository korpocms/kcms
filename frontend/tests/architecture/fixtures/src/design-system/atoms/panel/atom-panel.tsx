import type { CSSProperties, ReactElement } from "react";

// Forbidden: styling props and an index signature.
export function AtomPanel(props: {
  title: string;
  className?: string;
  style?: CSSProperties;
  [key: string]: unknown;
}): ReactElement {
  return <section>{String(props.title)}</section>;
}
