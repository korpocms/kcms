// Allowed: a listed template in its own folder.
import type { ReactElement, ReactNode } from "react";

export function TemplateCollection(props: {
  content: ReactNode;
}): ReactElement {
  return <div>{props.content}</div>;
}
