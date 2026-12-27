import type { ReactElement, ReactNode } from "react";
import {
  actionBar,
  besideSearch,
  content,
  list,
  page,
  pageWithActionBar,
  search,
  stickyToolbar,
  toolbar,
} from "./template-collection.css.ts";
import {
  OrgPageHeader,
  type PageHeaderProps,
} from "../../organisms/page-header/org-page-header.tsx";

/**
 * A page that lists records: a header with title, description, and the
 * primary action, an optional toolbar with search and filters, the table
 * of records, and an optional footer with the pages of a long list.
 * toolbarSearch, such as a search field, leads the toolbar and takes the
 * room its other controls leave, up to a readable width, so a filter
 * stays beside it also on a phone.
 * With isToolbarSticky the toolbar stays at the top of the screen while
 * the content scrolls, such as above a list that grows without end.
 * listToolbar, such as an OrgListToolbar, leads the list in place of the
 * toolbar and keeps itself at the top of the screen while the list
 * scrolls.
 * actionBar, such as the actions on the selected records, floats at the
 * bottom of the screen, also below a short list, and above the content
 * while it scrolls. overlays,
 * such as a side panel, dialogs, and toasts, render after the page.
 */
export function TemplateCollection(props: {
  header: PageHeaderProps;
  toolbar?: ReactNode;
  toolbarSearch?: ReactNode;
  listToolbar?: ReactNode;
  content: ReactNode;
  footer?: ReactNode;
  isToolbarSticky?: boolean;
  actionBar?: ReactNode;
  overlays?: ReactNode;
}): ReactElement {
  return (
    <div
      className={`${page} ${props.actionBar === undefined ? "" : pageWithActionBar}`}
    >
      <OrgPageHeader {...props.header} />
      <div className={list}>
        {props.listToolbar}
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
      {props.actionBar !== undefined && (
        <div className={actionBar}>{props.actionBar}</div>
      )}
      {props.overlays}
    </div>
  );
}
