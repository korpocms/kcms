import type { ReactElement, ReactNode } from "react";
import { content, list, page, toolbar } from "./template-collection.css.ts";

/**
 * A page that lists records: a header with title, description, and the
 * primary action, an optional toolbar with search and filters, the table
 * of records, and an optional footer with the pages of a long list.
 */
export function TemplateCollection(props: {
  header: ReactNode;
  toolbar?: ReactNode;
  content: ReactNode;
  footer?: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.header}
      <div className={list}>
        {props.toolbar !== undefined && (
          <div className={toolbar}>{props.toolbar}</div>
        )}
        <div className={content}>{props.content}</div>
        {props.footer}
      </div>
    </div>
  );
}
