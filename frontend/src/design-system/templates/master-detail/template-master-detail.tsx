import type { ReactElement, ReactNode } from "react";
import {
  columns,
  detail,
  master,
  masterToolbar,
  page,
  stickyDetail,
} from "./template-master-detail.css.ts";

/**
 * A page that lists entries next to the details of the chosen one, with
 * a navigation, such as a page header, above both. On narrow screens the
 * details follow the list. With masterToolbar, such as a search above
 * a list that grows without end, the toolbar stays at the top of the
 * screen while the list scrolls, and beside the list so do the details.
 */
export function TemplateMasterDetail(props: {
  navigation: ReactNode;
  master: ReactNode;
  detail: ReactNode;
  masterToolbar?: ReactNode;
}): ReactElement {
  const hasToolbar = props.masterToolbar !== undefined;
  return (
    <div className={page}>
      {props.navigation}
      <div className={columns}>
        <div className={master}>
          {hasToolbar && (
            <div className={masterToolbar}>{props.masterToolbar}</div>
          )}
          {props.master}
        </div>
        <div className={`${detail} ${hasToolbar ? stickyDetail : ""}`}>
          {props.detail}
        </div>
      </div>
    </div>
  );
}
