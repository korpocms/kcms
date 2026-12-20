// Allowed: a template that lays out the content it is given.
import type { ReactElement, ReactNode } from "react";
import { page } from "./template-page.css.ts";

export function TemplatePage(props: { content: ReactNode }): ReactElement {
  return <div className={page}>{props.content}</div>;
}
