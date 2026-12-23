import type { ReactElement, ReactNode } from "react";
import {
  besideSearch,
  content,
  list,
  page,
  search,
  stickyToolbar,
  toolbar,
} from "./template-collection.css.ts";

/**
 * A page that lists records: a header with title, description, and the
 * primary action, an optional toolbar with search and filters, the table
 * of records, and an optional footer with the pages of a long list.
 * toolbarSearch, such as a search field, leads the toolbar and takes the
 * room its other controls leave, up to a readable width, so a filter
 * stays beside it also on a phone.
 * With isToolbarSticky the toolbar stays at the top of the screen while
 * the content scrolls, such as above a list that grows without end.
 * overlays, such as a side panel, dialogs, and toasts, render after the
 * page.
 */
export function TemplateCollection(props: {
  header: ReactNode;
  toolbar?: ReactNode;
  toolbarSearch?: ReactNode;
  content: ReactNode;
  footer?: ReactNode;
  isToolbarSticky?: boolean;
  overlays?: ReactNode;
}): ReactElement {
  return (
    <div className={page}>
      {props.header}
      <div className={list}>
        {(props.toolbar !== undefined || props.toolbarSearch !== undefined) && (
          <div
            className={`${toolbar} ${props.isToolbarSticky === true ? stickyToolbar : ""}`}
          >
            {props.toolbarSearch !== undefined && (
              <div className={search}>{props.toolbarSearch}</div>
            )}
            {props.toolbarSearch === undefined ? (
              props.toolbar
            ) : (
              <div className={besideSearch}>{props.toolbar}</div>
            )}
          </div>
        )}
        <div className={content}>{props.content}</div>
        {props.footer}
      </div>
      {props.overlays}
    </div>
  );
}
