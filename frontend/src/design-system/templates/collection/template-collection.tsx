import type { ReactElement, ReactNode } from "react";
import {
  content,
  list,
  page,
  stickyToolbar,
  toolbar,
} from "./template-collection.css.ts";

/**
 * A page that lists records: a header with title, description, and the
 * primary action, an optional toolbar with search and filters, the table
 * of records, and an optional footer with the pages of a long list.
 * With isToolbarSticky the toolbar stays at the top of the screen while
 * the content scrolls, such as above a list that grows without end.
 * overlays, such as a side panel, dialogs, and toasts, render after the
 * page.
 */
export function TemplateCollection(props: {
  header: ReactNode;
  toolbar?: ReactNode;
  content: ReactNode;
  footer?: ReactNode;
  isToolbarSticky?: boolean;
  overlays?: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.header}
      <div className={list}>
        {props.toolbar !== undefined && (
          <div
            className={`${toolbar} ${props.isToolbarSticky === true ? stickyToolbar : ""}`}
          >
            {props.toolbar}
          </div>
        )}
        <div className={content}>{props.content}</div>
        {props.footer}
      </div>
      {props.overlays}
    </div>
  );
}
